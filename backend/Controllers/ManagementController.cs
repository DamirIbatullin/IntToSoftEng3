// Controllers/ManagementController.cs
using System.Data;
using System.Data.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using EasyLang.Data;
using EasyLang.Models;

namespace EasyLang.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/[controller]")]
    public class ManagementController : ControllerBase
    {
        private readonly AppDbContext _context;

        public ManagementController(AppDbContext context)
        {
            _context = context;
        }

        private bool IsManagementRole(string? role)
        {
            return role == "Project Manager" ||
                   role == "Department Manager" ||
                   role == "Manager" ||
                   role == "Admin";
        }

        private static List<DateOnly> GetWorkingDays(DateOnly start, DateOnly end)
        {
            var result = new List<DateOnly>();
            if (end < start) return result;
            for (var d = start; d <= end; d = d.AddDays(1))
            {
                if (d.DayOfWeek != DayOfWeek.Saturday && d.DayOfWeek != DayOfWeek.Sunday)
                {
                    result.Add(d);
                }
            }
            return result;
        }

        private static List<DateOnly> GetNextWorkingDays(DateOnly start, int count)
        {
            var result = new List<DateOnly>();
            var cursor = start;
            int safety = 0;
            while (result.Count < count && safety < 60)
            {
                if (cursor.DayOfWeek != DayOfWeek.Saturday && cursor.DayOfWeek != DayOfWeek.Sunday)
                {
                    result.Add(cursor);
                }
                cursor = cursor.AddDays(1);
                safety++;
            }
            return result;
        }

        // =========================================================================
        // STORY #12: Translator Availability Overview & Calendar Matrix
        // =========================================================================
        [HttpGet("translator-availability")]
        public async Task<IActionResult> GetTranslatorAvailability(
            [FromQuery] string? startDate = null,
            [FromQuery] int days = 14,
            [FromQuery] decimal dailyCapacityHours = 8.0m,
            [FromQuery] string? search = null,
            [FromQuery] string? status = null)
        {
            var userRole = User.Claims.FirstOrDefault(c => c.Type == System.Security.Claims.ClaimTypes.Role)?.Value;
            if (!IsManagementRole(userRole))
            {
                return Forbid();
            }

            days = Math.Clamp(days, 7, 28);
            dailyCapacityHours = Math.Clamp(dailyCapacityHours, 1.0m, 24.0m);

            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            DateOnly windowStart;
            if (!string.IsNullOrWhiteSpace(startDate) && DateOnly.TryParse(startDate, out var parsedStart))
            {
                windowStart = parsedStart;
            }
            else
            {
                // Default to Monday of the current week for a clean Mon-Sun 2-week matrix
                int diffToMonday = ((int)today.DayOfWeek - (int)DayOfWeek.Monday + 7) % 7;
                windowStart = today.AddDays(-diffToMonday);
            }

            var windowEnd = windowStart.AddDays(days - 1);
            var horizonEnd = today.AddDays(60);

            var translators = await _context.Employees
                .Where(e => e.Role == "Translator")
                .OrderBy(e => e.Initials)
                .ToListAsync();

            var activities = await _context.Activities.ToListAsync();
            var projects = await _context.Projects.ToDictionaryAsync(p => p.Id, p => p);
            var allLogs = await _context.DailyWorkRecords.ToListAsync();

            var progressByActivity = allLogs
                .GroupBy(l => l.ActivityId)
                .ToDictionary(g => g.Key, g => Math.Min(100.00m, g.Sum(x => x.ProgressPercentage)));

            var actualHoursByTranslatorDay = allLogs
                .Where(l => l.LogDate >= windowStart && l.LogDate <= windowEnd)
                .GroupBy(l => (l.TranslatorId, l.LogDate))
                .ToDictionary(g => g.Key, g => Math.Round(g.Sum(x => x.HoursSpent ?? 0m), 1));

            var windowDates = Enumerable.Range(0, days)
                .Select(offset => windowStart.AddDays(offset))
                .ToList();

            var next5WorkDays = GetNextWorkingDays(today, 5);
            decimal weeklyCapacityHours = dailyCapacityHours * 5.0m;

            var translatorRows = new List<object>();
            int freeCount = 0;
            int availableCount = 0;
            int nearCapacityCount = 0;
            int overloadedCount = 0;
            decimal grandTotalRemainingHours = 0m;
            decimal utilizationSum = 0m;

            foreach (var tr in translators)
            {
                if (!string.IsNullOrWhiteSpace(search) &&
                    !tr.Initials.Contains(search.Trim(), StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var trActivities = activities.Where(a => a.TranslatorId == tr.Id).ToList();

                // Accumulate scheduled hours per date across the 60-day horizon
                var dayLoadMap = new Dictionary<DateOnly, decimal>();
                var dayProjectsMap = new Dictionary<DateOnly, List<object>>();
                var activeProjectSummaries = new List<object>();

                decimal totalPlannedHours = 0m;
                decimal totalActiveRemainingHours = 0m;
                var distinctActiveProjects = new HashSet<int>();

                foreach (var act in trActivities)
                {
                    projects.TryGetValue(act.ProjectId, out var proj);
                    decimal planned = act.PlannedHours > 0 ? act.PlannedHours : 28.0m;
                    decimal baseProg = progressByActivity.GetValueOrDefault(act.Id);
                    decimal setback = act.CorrectionSetbackPercentage ?? 0m;
                    decimal effectiveProg = act.EffectiveProgress ?? Math.Max(0m, baseProg - setback);

                    bool isDone = (act.Status == "Approved" || act.Status == "Completed") ||
                                  (effectiveProg >= 100.00m && act.Status != "Revision Requested");

                    if (isDone) continue;

                    totalPlannedHours += planned;
                    distinctActiveProjects.Add(act.ProjectId);

                    decimal autoRem = Math.Round(planned * Math.Max(0m, 100.00m - effectiveProg) / 100.00m * 2.0m, MidpointRounding.AwayFromZero) / 2.0m;
                    decimal remHours = act.RemainingHoursEstimate ?? autoRem;
                    if (remHours <= 0m && act.Status == "Revision Requested")
                    {
                        remHours = Math.Round(planned * 0.15m, 1);
                    }
                    if (remHours <= 0m) continue;

                    totalActiveRemainingHours += remHours;

                    DateOnly? dueDate = proj?.DueDate.HasValue == true
                        ? DateOnly.FromDateTime(proj.DueDate.Value)
                        : null;

                    bool isOverdue = dueDate.HasValue && dueDate.Value < today;

                    List<DateOnly> allocationDays;
                    if (dueDate.HasValue && dueDate.Value >= today)
                    {
                        var clampedEnd = dueDate.Value > horizonEnd ? horizonEnd : dueDate.Value;
                        allocationDays = GetWorkingDays(today, clampedEnd);
                        if (allocationDays.Count == 0)
                        {
                            // Due on a weekend — allocate to the next working day or today
                            allocationDays = GetNextWorkingDays(today, 1);
                        }
                    }
                    else
                    {
                        // Overdue or unscheduled active work represents immediate 1-week workload pressure
                        allocationDays = GetNextWorkingDays(today, 5);
                    }

                    decimal perDayHours = Math.Round(remHours / Math.Max(1, allocationDays.Count), 2);
                    foreach (var d in allocationDays)
                    {
                        dayLoadMap[d] = dayLoadMap.GetValueOrDefault(d) + perDayHours;
                        if (!dayProjectsMap.TryGetValue(d, out var projList))
                        {
                            projList = new List<object>();
                            dayProjectsMap[d] = projList;
                        }
                        projList.Add(new
                        {
                            projectId = act.ProjectId,
                            projectNumber = proj?.ProjectNumber ?? 0,
                            projectName = proj?.Name ?? $"Project #{act.ProjectId}",
                            activityName = act.Name,
                            hours = Math.Round(perDayHours, 1),
                            isOverdue
                        });
                    }

                    activeProjectSummaries.Add(new
                    {
                        projectId = act.ProjectId,
                        projectNumber = proj?.ProjectNumber ?? 0,
                        projectName = proj?.Name ?? $"Project #{act.ProjectId}",
                        activityId = act.Id,
                        activityName = act.Name,
                        status = act.Status ?? "In Progress",
                        dueDate = dueDate?.ToString("yyyy-MM-dd"),
                        remainingHours = Math.Round(remHours, 1),
                        effectiveProgress = Math.Round(effectiveProg, 1),
                        isOverdue
                    });
                }

                // Compute next-5-working-days utilization %
                decimal next5DaysLoad = next5WorkDays.Sum(d => dayLoadMap.GetValueOrDefault(d));
                decimal utilizationPct = weeklyCapacityHours > 0
                    ? Math.Round((next5DaysLoad / weeklyCapacityHours) * 100.0m, 1)
                    : 0m;

                string availabilityStatus;
                if (totalActiveRemainingHours <= 0m || utilizationPct < 10.0m)
                {
                    availabilityStatus = "Free";
                }
                else if (utilizationPct < 80.0m)
                {
                    availabilityStatus = "Available";
                }
                else if (utilizationPct <= 100.0m)
                {
                    availabilityStatus = "Near Capacity";
                }
                else
                {
                    availabilityStatus = "Overloaded";
                }

                // Find next free working day (<= 50% daily capacity scheduled, i.e. >= 4h free)
                string? nextFreeDate = null;
                bool isFreeToday = false;
                var scanDays = GetNextWorkingDays(today, 45);
                foreach (var d in scanDays)
                {
                    if (dayLoadMap.GetValueOrDefault(d) <= (dailyCapacityHours * 0.5m))
                    {
                        nextFreeDate = d.ToString("yyyy-MM-dd");
                        isFreeToday = d == today || (today.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday && d == scanDays.FirstOrDefault());
                        break;
                    }
                }

                // Build calendar cells for the requested window
                var calendarCells = windowDates.Select(d =>
                {
                    bool isWeekend = d.DayOfWeek == DayOfWeek.Saturday || d.DayOfWeek == DayOfWeek.Sunday;
                    decimal scheduled = isWeekend ? 0m : Math.Round(dayLoadMap.GetValueOrDefault(d), 1);
                    decimal logged = actualHoursByTranslatorDay.GetValueOrDefault((tr.Id, d));
                    decimal displayHours = d < today ? logged : scheduled;
                    decimal dayUtilPct = isWeekend
                        ? 0m
                        : Math.Round((displayHours / dailyCapacityHours) * 100.0m, 0);

                    string dayState;
                    if (isWeekend) dayState = "Weekend";
                    else if (displayHours <= 0.05m) dayState = "Free";
                    else if (displayHours <= dailyCapacityHours * 0.5m) dayState = "Light";
                    else if (displayHours <= dailyCapacityHours) dayState = "Optimal";
                    else dayState = "Overloaded";

                    dayProjectsMap.TryGetValue(d, out var dayProjs);

                    return new
                    {
                        date = d.ToString("yyyy-MM-dd"),
                        isWeekend,
                        isPast = d < today,
                        isToday = d == today,
                        scheduledHours = scheduled,
                        loggedHours = logged,
                        displayHours,
                        freeHours = isWeekend ? 0m : Math.Max(0m, Math.Round(dailyCapacityHours - displayHours, 1)),
                        utilizationPct = dayUtilPct,
                        dayState,
                        projects = dayProjs ?? new List<object>()
                    };
                }).ToList();

                // Update aggregate KPIs before optional status filter
                grandTotalRemainingHours += totalActiveRemainingHours;
                utilizationSum += utilizationPct;
                switch (availabilityStatus)
                {
                    case "Free": freeCount++; break;
                    case "Available": availableCount++; break;
                    case "Near Capacity": nearCapacityCount++; break;
                    case "Overloaded": overloadedCount++; break;
                }

                if (!string.IsNullOrWhiteSpace(status) && status != "All")
                {
                    if (status == "FreeOrAvailable")
                    {
                        if (availabilityStatus != "Free" && availabilityStatus != "Available") continue;
                    }
                    else if (!string.Equals(availabilityStatus, status, StringComparison.OrdinalIgnoreCase))
                    {
                        continue;
                    }
                }

                translatorRows.Add(new
                {
                    translatorId = tr.Id,
                    initials = tr.Initials,
                    fullName = tr.FullName,
                    activeProjectsCount = distinctActiveProjects.Count,
                    activeActivitiesCount = activeProjectSummaries.Count,
                    totalPlannedHours = Math.Round(totalPlannedHours, 1),
                    totalActiveRemainingHours = Math.Round(totalActiveRemainingHours, 1),
                    next5WorkDaysHours = Math.Round(next5DaysLoad, 1),
                    weeklyCapacityHours = Math.Round(weeklyCapacityHours, 1),
                    utilizationPercentage = utilizationPct,
                    availabilityStatus,
                    isFreeToday,
                    nextFreeDate,
                    activeProjects = activeProjectSummaries.Take(8).ToList(),
                    calendar = calendarCells
                });
            }

            int totalEvaluated = freeCount + availableCount + nearCapacityCount + overloadedCount;

            return Ok(new
            {
                windowStart = windowStart.ToString("yyyy-MM-dd"),
                windowEnd = windowEnd.ToString("yyyy-MM-dd"),
                today = today.ToString("yyyy-MM-dd"),
                days,
                dailyCapacityHours,
                weeklyCapacityHours,
                dates = windowDates.Select(d => new
                {
                    date = d.ToString("yyyy-MM-dd"),
                    dayShort = d.ToString("ddd"),
                    dayNum = d.Day,
                    monthShort = d.ToString("MMM"),
                    isWeekend = d.DayOfWeek == DayOfWeek.Saturday || d.DayOfWeek == DayOfWeek.Sunday,
                    isToday = d == today
                }),
                summary = new
                {
                    totalTranslators = totalEvaluated,
                    freeCount,
                    availableCount,
                    nearCapacityCount,
                    overloadedCount,
                    totalActiveRemainingHours = Math.Round(grandTotalRemainingHours, 1),
                    averageUtilizationPercentage = totalEvaluated > 0
                        ? Math.Round(utilizationSum / totalEvaluated, 1)
                        : 0m
                },
                translators = translatorRows
            });
        }

        // =========================================================================
        // STORY #13: View Translator Mistakes (Aggregate SQL Quality & Coaching)
        // =========================================================================
        [HttpGet("translator-mistakes")]
        public async Task<IActionResult> GetTranslatorMistakes(
            [FromQuery] string? search = null,
            [FromQuery] bool flaggedOnly = false)
        {
            var userRole = User.Claims.FirstOrDefault(c => c.Type == System.Security.Claims.ClaimTypes.Role)?.Value;
            if (!IsManagementRole(userRole))
            {
                return Forbid();
            }

            var connection = _context.Database.GetDbConnection();
            bool shouldClose = connection.State != ConnectionState.Open;
            if (shouldClose)
            {
                await connection.OpenAsync();
            }

            var translatorStats = new List<TranslatorMistakeRow>();

            try
            {
                // Aggregate SQL Query: Historical Mistakes & Severity Breakdown per Translator
                const string translatorSql = @"
                    WITH translator_activity AS (
                        SELECT
                            a.translator_id,
                            COUNT(DISTINCT a.id) AS total_activities_count,
                            COUNT(DISTINCT a.project_id) AS total_projects_count
                        FROM ""Activity"" a
                        GROUP BY a.translator_id
                    ),
                    translator_defects AS (
                        SELECT
                            a.translator_id,
                            COUNT(td.id) AS total_defects,
                            COUNT(td.id) FILTER (WHERE NOT td.is_resolved) AS open_defects,
                            COUNT(td.id) FILTER (WHERE td.is_resolved) AS resolved_defects,
                            COUNT(td.id) FILTER (WHERE LOWER(td.severity) = 'critical') AS critical_defects,
                            COUNT(td.id) FILTER (WHERE LOWER(td.severity) = 'major') AS major_defects,
                            COUNT(td.id) FILTER (WHERE LOWER(td.severity) = 'minor') AS minor_defects,
                            COALESCE(SUM(
                                CASE LOWER(td.severity)
                                    WHEN 'critical' THEN 3
                                    WHEN 'major' THEN 2
                                    WHEN 'minor' THEN 1
                                    ELSE 1
                                END
                            ), 0) AS weighted_mistake_score,
                            MAX(td.created_at) AS last_defect_at
                        FROM ""TranslationDefect"" td
                        INNER JOIN ""Activity"" a ON td.activity_id = a.id
                        GROUP BY a.translator_id
                    ),
                    top_categories AS (
                        SELECT DISTINCT ON (a.translator_id)
                            a.translator_id,
                            td.error_category AS top_error_category
                        FROM ""TranslationDefect"" td
                        INNER JOIN ""Activity"" a ON td.activity_id = a.id
                        GROUP BY a.translator_id, td.error_category
                        ORDER BY a.translator_id, COUNT(*) DESC, td.error_category ASC
                    )
                    SELECT
                        e.id AS translator_id,
                        e.initials,
                        COALESCE(ta.total_activities_count, 0) AS total_activities,
                        COALESCE(ta.total_projects_count, 0) AS total_projects,
                        COALESCE(td.total_defects, 0) AS total_defects,
                        COALESCE(td.open_defects, 0) AS open_defects,
                        COALESCE(td.resolved_defects, 0) AS resolved_defects,
                        COALESCE(td.critical_defects, 0) AS critical_defects,
                        COALESCE(td.major_defects, 0) AS major_defects,
                        COALESCE(td.minor_defects, 0) AS minor_defects,
                        COALESCE(td.weighted_mistake_score, 0) AS weighted_mistake_score,
                        COALESCE(tc.top_error_category, 'None') AS top_error_category,
                        td.last_defect_at
                    FROM ""Employee"" e
                    LEFT JOIN translator_activity ta ON ta.translator_id = e.id
                    LEFT JOIN translator_defects td ON td.translator_id = e.id
                    LEFT JOIN top_categories tc ON tc.translator_id = e.id
                    WHERE e.role = 'Translator'
                    ORDER BY
                        COALESCE(td.weighted_mistake_score, 0) DESC,
                        COALESCE(td.total_defects, 0) DESC,
                        e.initials ASC;";

                using (var cmd = connection.CreateCommand())
                {
                    cmd.CommandText = translatorSql;
                    using var reader = await cmd.ExecuteReaderAsync();
                    while (await reader.ReadAsync())
                    {
                        var totalDefects = Convert.ToInt32(reader.GetValue(reader.GetOrdinal("total_defects")));
                        var openDefects = Convert.ToInt32(reader.GetValue(reader.GetOrdinal("open_defects")));
                        var resolvedDefects = Convert.ToInt32(reader.GetValue(reader.GetOrdinal("resolved_defects")));
                        var criticalDefects = Convert.ToInt32(reader.GetValue(reader.GetOrdinal("critical_defects")));
                        var majorDefects = Convert.ToInt32(reader.GetValue(reader.GetOrdinal("major_defects")));
                        var minorDefects = Convert.ToInt32(reader.GetValue(reader.GetOrdinal("minor_defects")));
                        var weightedScore = Convert.ToInt32(reader.GetValue(reader.GetOrdinal("weighted_mistake_score")));
                        var lastDefectObj = reader.GetValue(reader.GetOrdinal("last_defect_at"));
                        DateTime? lastDefectAt = lastDefectObj == DBNull.Value ? null : Convert.ToDateTime(lastDefectObj);

                        bool isUrgent = criticalDefects >= 2 || totalDefects >= 4 || weightedScore >= 7;
                        bool isFlagged = isUrgent || totalDefects >= 2 || openDefects >= 2 || criticalDefects >= 1;

                        string coachingPriority = isUrgent
                            ? "Urgent"
                            : (isFlagged ? "Recommended" : (totalDefects > 0 ? "Monitor" : "Good"));

                        string coachingReason = isUrgent
                            ? (criticalDefects >= 2
                                ? $"{criticalDefects} Critical mistakes logged"
                                : $"{totalDefects} frequent mistakes (score {weightedScore})")
                            : (isFlagged
                                ? (criticalDefects >= 1
                                    ? $"{criticalDefects} Critical & {totalDefects} total mistakes"
                                    : $"{totalDefects} recurring mistakes logged")
                                : (totalDefects > 0 ? "Single minor/isolated mistake" : "Zero historical mistakes"));

                        translatorStats.Add(new TranslatorMistakeRow
                        {
                            TranslatorId = reader.GetInt32(reader.GetOrdinal("translator_id")),
                            Initials = reader.GetString(reader.GetOrdinal("initials")),
                            TotalActivities = Convert.ToInt32(reader.GetValue(reader.GetOrdinal("total_activities"))),
                            TotalProjects = Convert.ToInt32(reader.GetValue(reader.GetOrdinal("total_projects"))),
                            TotalDefects = totalDefects,
                            OpenDefects = openDefects,
                            ResolvedDefects = resolvedDefects,
                            CriticalDefects = criticalDefects,
                            MajorDefects = majorDefects,
                            MinorDefects = minorDefects,
                            WeightedMistakeScore = weightedScore,
                            TopErrorCategory = reader.GetString(reader.GetOrdinal("top_error_category")),
                            LastDefectAt = lastDefectAt?.ToString("yyyy-MM-dd"),
                            NeedsCoaching = isFlagged,
                            CoachingPriority = coachingPriority,
                            CoachingReason = coachingReason
                        });
                    }
                }
            }
            finally
            {
                if (shouldClose)
                {
                    await connection.CloseAsync();
                }
            }

            // Compute organization-wide summary KPIs prior to search/flag filtering
            int totalTranslators = translatorStats.Count;
            int flaggedCount = translatorStats.Count(t => t.NeedsCoaching);
            int urgentCount = translatorStats.Count(t => t.CoachingPriority == "Urgent");
            int totalDefectsAll = translatorStats.Sum(t => t.TotalDefects);
            int totalOpenAll = translatorStats.Sum(t => t.OpenDefects);
            int totalCriticalAll = translatorStats.Sum(t => t.CriticalDefects);

            IEnumerable<TranslatorMistakeRow> filtered = translatorStats;
            if (!string.IsNullOrWhiteSpace(search))
            {
                string q = search.Trim();
                filtered = filtered.Where(t =>
                    t.Initials.Contains(q, StringComparison.OrdinalIgnoreCase) ||
                    t.TopErrorCategory.Contains(q, StringComparison.OrdinalIgnoreCase));
            }
            if (flaggedOnly)
            {
                filtered = filtered.Where(t => t.NeedsCoaching);
            }

            return Ok(new
            {
                summary = new
                {
                    totalTranslators,
                    flaggedForCoachingCount = flaggedCount,
                    urgentCoachingCount = urgentCount,
                    totalHistoricalDefects = totalDefectsAll,
                    totalOpenDefects = totalOpenAll,
                    totalCriticalDefects = totalCriticalAll
                },
                translators = filtered.Select(t => new
                {
                    translatorId = t.TranslatorId,
                    initials = t.Initials,
                    totalActivities = t.TotalActivities,
                    totalProjects = t.TotalProjects,
                    totalDefects = t.TotalDefects,
                    openDefects = t.OpenDefects,
                    resolvedDefects = t.ResolvedDefects,
                    criticalDefects = t.CriticalDefects,
                    majorDefects = t.MajorDefects,
                    minorDefects = t.MinorDefects,
                    weightedMistakeScore = t.WeightedMistakeScore,
                    topErrorCategory = t.TopErrorCategory,
                    lastDefectAt = t.LastDefectAt,
                    needsCoaching = t.NeedsCoaching,
                    coachingPriority = t.CoachingPriority,
                    coachingReason = t.CoachingReason
                }).ToList()
            });
        }

        [HttpGet("translator-mistakes/{translatorId:int}")]
        public async Task<IActionResult> GetTranslatorMistakeDetails(int translatorId)
        {
            var userRole = User.Claims.FirstOrDefault(c => c.Type == System.Security.Claims.ClaimTypes.Role)?.Value;
            if (!IsManagementRole(userRole))
            {
                return Forbid();
            }

            var translator = await _context.Employees.FindAsync(translatorId);
            if (translator == null)
            {
                return NotFound(new { error = "Translator not found" });
            }

            var defects = new List<object>();
            var categoryCounts = new List<object>();

            var connection = _context.Database.GetDbConnection();
            bool shouldClose = connection.State != ConnectionState.Open;
            if (shouldClose)
            {
                await connection.OpenAsync();
            }

            try
            {
                const string detailSql = @"
                    SELECT
                        td.id,
                        td.activity_id,
                        a.name AS activity_name,
                        td.project_id,
                        p.project_number,
                        p.name AS project_name,
                        ed.initials AS editor_initials,
                        td.error_category,
                        td.severity,
                        td.location_reference,
                        td.revision_comment,
                        td.is_resolved,
                        td.created_at
                    FROM ""TranslationDefect"" td
                    INNER JOIN ""Activity"" a ON td.activity_id = a.id
                    INNER JOIN ""Project"" p ON td.project_id = p.id
                    LEFT JOIN ""Employee"" ed ON td.editor_id = ed.id
                    WHERE a.translator_id = @translatorId
                    ORDER BY td.created_at DESC, td.id DESC
                    LIMIT 50;";

                using (var cmd = connection.CreateCommand())
                {
                    cmd.CommandText = detailSql;
                    var param = new NpgsqlParameter("@translatorId", translatorId);
                    cmd.Parameters.Add(param);

                    using var reader = await cmd.ExecuteReaderAsync();
                    while (await reader.ReadAsync())
                    {
                        defects.Add(new
                        {
                            id = reader.GetInt32(reader.GetOrdinal("id")),
                            activityId = reader.GetInt32(reader.GetOrdinal("activity_id")),
                            activityName = reader.GetString(reader.GetOrdinal("activity_name")),
                            projectId = reader.GetInt32(reader.GetOrdinal("project_id")),
                            projectNumber = reader.GetInt64(reader.GetOrdinal("project_number")),
                            projectName = reader.GetString(reader.GetOrdinal("project_name")),
                            editorInitials = reader.IsDBNull(reader.GetOrdinal("editor_initials")) ? "CE" : reader.GetString(reader.GetOrdinal("editor_initials")),
                            errorCategory = reader.GetString(reader.GetOrdinal("error_category")),
                            severity = reader.GetString(reader.GetOrdinal("severity")),
                            locationReference = reader.IsDBNull(reader.GetOrdinal("location_reference")) ? null : reader.GetString(reader.GetOrdinal("location_reference")),
                            revisionComment = reader.GetString(reader.GetOrdinal("revision_comment")),
                            isResolved = reader.GetBoolean(reader.GetOrdinal("is_resolved")),
                            createdAt = reader.GetDateTime(reader.GetOrdinal("created_at")).ToString("yyyy-MM-dd HH:mm")
                        });
                    }
                }

                const string catSql = @"
                    SELECT
                        td.error_category,
                        COUNT(*) AS count
                    FROM ""TranslationDefect"" td
                    INNER JOIN ""Activity"" a ON td.activity_id = a.id
                    WHERE a.translator_id = @translatorId
                    GROUP BY td.error_category
                    ORDER BY count DESC;";

                using (var cmd = connection.CreateCommand())
                {
                    cmd.CommandText = catSql;
                    cmd.Parameters.Add(new NpgsqlParameter("@translatorId", translatorId));
                    using var reader = await cmd.ExecuteReaderAsync();
                    while (await reader.ReadAsync())
                    {
                        categoryCounts.Add(new
                        {
                            category = reader.GetString(reader.GetOrdinal("error_category")),
                            count = Convert.ToInt32(reader.GetValue(reader.GetOrdinal("count")))
                        });
                    }
                }
            }
            finally
            {
                if (shouldClose)
                {
                    await connection.CloseAsync();
                }
            }

            return Ok(new
            {
                translatorId = translator.Id,
                initials = translator.Initials,
                categoryBreakdown = categoryCounts,
                defects
            });
        }

        // =========================================================================
        // STORY #16: One-Click Task Transfer
        // Preserves historical DailyWorkRecord / WeeklyEstimation logs for billing
        // while shifting active Activity ownership to the replacement translator.
        // =========================================================================
        public class TaskTransferRequest
        {
            public int FromTranslatorId { get; set; }
            public int ToTranslatorId { get; set; }
            public List<int>? ActivityIds { get; set; }
            public string? Reason { get; set; }
        }

        [HttpGet("translators/{translatorId:int}/open-tasks")]
        public async Task<IActionResult> GetTranslatorOpenTasks(int translatorId)
        {
            var userRole = User.Claims.FirstOrDefault(c => c.Type == System.Security.Claims.ClaimTypes.Role)?.Value;
            if (!IsManagementRole(userRole)) return Forbid();

            var translator = await _context.Employees.FindAsync(translatorId);
            if (translator == null) return NotFound(new { error = "Translator not found." });

            var openActivities = await _context.Activities
                .Where(a => a.TranslatorId == translatorId && a.Status != "Approved" && a.Status != "Completed")
                .ToListAsync();

            var activityIds = openActivities.Select(a => a.Id).ToList();
            var projectIds = openActivities.Select(a => a.ProjectId).Distinct().ToList();

            var projects = await _context.Projects
                .Where(p => projectIds.Contains(p.Id))
                .ToDictionaryAsync(p => p.Id, p => p);

            var logs = await _context.DailyWorkRecords
                .Where(d => activityIds.Contains(d.ActivityId))
                .ToListAsync();

            var todayDate = DateTime.UtcNow.Date;
            var tasks = openActivities.Select(a =>
            {
                projects.TryGetValue(a.ProjectId, out var proj);
                var actLogs = logs.Where(l => l.ActivityId == a.Id).ToList();
                decimal loggedHours = Math.Round(actLogs.Sum(l => l.HoursSpent ?? 0m), 2);
                decimal loggedProgress = Math.Min(100.00m, Math.Round(actLogs.Sum(l => l.ProgressPercentage), 2));
                DateTime? effectiveDueDate = proj?.DueDate?.Date ?? proj?.CreatedAt?.Date;
                bool isOverdue = (effectiveDueDate.HasValue && todayDate > effectiveDueDate.Value) ||
                                 string.Equals(proj?.HealthStatus, "Delayed", StringComparison.OrdinalIgnoreCase);

                return new
                {
                    activityId = a.Id,
                    projectId = a.ProjectId,
                    projectNumber = proj?.ProjectNumber ?? 0,
                    projectName = proj?.Name ?? $"Project #{a.ProjectId}",
                    activityName = a.Name,
                    status = a.Status ?? "Pending Start",
                    plannedHours = a.PlannedHours,
                    remainingHoursEstimate = a.RemainingHoursEstimate ?? a.PlannedHours,
                    effectiveProgress = a.EffectiveProgress ?? loggedProgress,
                    preservedLoggedHours = loggedHours,
                    preservedLogEntriesCount = actLogs.Count,
                    dueDate = effectiveDueDate?.ToString("yyyy-MM-dd"),
                    isOverdue
                };
            }).ToList();

            return Ok(new
            {
                translatorId = translator.Id,
                initials = translator.Initials,
                fullName = translator.FullName,
                openTasksCount = tasks.Count,
                totalPreservedLoggedHours = Math.Round(tasks.Sum(t => t.preservedLoggedHours), 2),
                totalRemainingHours = Math.Round(tasks.Sum(t => t.remainingHoursEstimate), 2),
                tasks
            });
        }

        [HttpPost("transfer-tasks")]
        public async Task<IActionResult> TransferOpenTasks([FromBody] TaskTransferRequest request)
        {
            var userRole = User.Claims.FirstOrDefault(c => c.Type == System.Security.Claims.ClaimTypes.Role)?.Value;
            if (!IsManagementRole(userRole)) return Forbid();

            var userIdClaim = User.Claims.FirstOrDefault(c => c.Type == System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
            int.TryParse(userIdClaim, out int managerId);

            if (request.FromTranslatorId == request.ToTranslatorId)
            {
                return BadRequest(new { error = "Source and replacement translators must be different." });
            }

            var fromTranslator = await _context.Employees.FindAsync(request.FromTranslatorId);
            var toTranslator = await _context.Employees.FindAsync(request.ToTranslatorId);

            if (fromTranslator == null || toTranslator == null)
            {
                return NotFound(new { error = "Source or replacement translator not found." });
            }

            if (toTranslator.Role != "Translator")
            {
                return BadRequest(new { error = "Replacement employee must have the Translator role." });
            }

            if (request.ActivityIds != null && !request.ActivityIds.Any())
            {
                return BadRequest(new { error = "Please select at least one task to transfer." });
            }

            var query = _context.Activities
                .Where(a => a.TranslatorId == request.FromTranslatorId && a.Status != "Approved" && a.Status != "Completed");

            if (request.ActivityIds != null && request.ActivityIds.Any())
            {
                query = query.Where(a => request.ActivityIds.Contains(a.Id));
            }

            var tasksToTransfer = await query.ToListAsync();
            if (!tasksToTransfer.Any())
            {
                return BadRequest(new { error = $"Translator {fromTranslator.Initials} has no open tasks to transfer." });
            }

            var transferredIds = tasksToTransfer.Select(a => a.Id).ToList();
            var projectIds = tasksToTransfer.Select(a => a.ProjectId).Distinct().ToList();
            var projects = await _context.Projects
                .Where(p => projectIds.Contains(p.Id))
                .ToDictionaryAsync(p => p.Id, p => p);

            // Historical DailyWorkRecord and WeeklyEstimation records remain untouched (linked to FromTranslatorId for billing)
            var historicalHoursByActivity = await _context.DailyWorkRecords
                .Where(d => transferredIds.Contains(d.ActivityId) && d.TranslatorId == request.FromTranslatorId)
                .GroupBy(d => d.ActivityId)
                .Select(g => new { ActivityId = g.Key, Hours = g.Sum(x => x.HoursSpent ?? 0m) })
                .ToDictionaryAsync(x => x.ActivityId, x => Math.Round(x.Hours, 2));

            foreach (var activity in tasksToTransfer)
            {
                activity.TranslatorId = request.ToTranslatorId;

                decimal preservedHours = historicalHoursByActivity.GetValueOrDefault(activity.Id, 0m);
                _context.TaskTransferLogs.Add(new TaskTransferLog
                {
                    ActivityId = activity.Id,
                    ProjectId = activity.ProjectId,
                    FromTranslatorId = request.FromTranslatorId,
                    ToTranslatorId = request.ToTranslatorId,
                    TransferredById = managerId > 0 ? managerId : 1,
                    PreservedLoggedHours = preservedHours,
                    Reason = string.IsNullOrWhiteSpace(request.Reason)
                        ? "One-click workload & delay mitigation transfer"
                        : request.Reason.Trim(),
                    TransferredAt = DateTime.UtcNow
                });

                // Notify replacement translator
                var projName = projects.TryGetValue(activity.ProjectId, out var proj) ? proj.Name : $"Project #{activity.ProjectId}";
                _context.AlertNotifications.Add(new AlertNotification
                {
                    UserId = request.ToTranslatorId,
                    ProjectId = activity.ProjectId,
                    ActivityId = activity.Id,
                    AlertType = "TaskTransferred",
                    Severity = "Info",
                    Title = $"New Task Transferred: {projName}",
                    Message = $"Activity '{activity.Name}' has been reassigned to you from {fromTranslator.Initials}. Remaining estimate: {activity.RemainingHoursEstimate ?? activity.PlannedHours:F1}h.",
                    IsDismissed = false,
                    CreatedAt = DateTime.UtcNow
                });
            }

            // Dismiss pending missing-log alerts for the previous translator on these activities
            var oldAlerts = await _context.AlertNotifications
                .Where(a => a.UserId == request.FromTranslatorId &&
                            a.ActivityId.HasValue &&
                            transferredIds.Contains(a.ActivityId.Value) &&
                            !a.IsDismissed)
                .ToListAsync();

            foreach (var alert in oldAlerts)
            {
                alert.IsDismissed = true;
            }

            await _context.SaveChangesAsync();

            decimal totalPreservedHours = historicalHoursByActivity.Values.Sum();

            return Ok(new
            {
                message = $"Transferred {tasksToTransfer.Count} open task(s) from {fromTranslator.Initials} to {toTranslator.Initials}. Preserved {totalPreservedHours:F1}h of historical billing logs.",
                transferredCount = tasksToTransfer.Count,
                fromTranslatorInitials = fromTranslator.Initials,
                toTranslatorInitials = toTranslator.Initials,
                preservedBillingHours = Math.Round(totalPreservedHours, 2),
                transferredActivityIds = transferredIds
            });
        }

        [HttpGet("transfer-logs")]
        public async Task<IActionResult> GetTransferLogs()
        {
            var userRole = User.Claims.FirstOrDefault(c => c.Type == System.Security.Claims.ClaimTypes.Role)?.Value;
            if (!IsManagementRole(userRole)) return Forbid();

            var logs = await _context.TaskTransferLogs
                .OrderByDescending(t => t.TransferredAt)
                .Take(50)
                .ToListAsync();

            var employees = await _context.Employees.ToDictionaryAsync(e => e.Id, e => e.Initials);
            var projects = await _context.Projects.ToDictionaryAsync(p => p.Id, p => p.Name);

            return Ok(logs.Select(l => new
            {
                id = l.Id,
                activityId = l.ActivityId,
                projectId = l.ProjectId,
                projectName = projects.GetValueOrDefault(l.ProjectId, $"Project #{l.ProjectId}"),
                fromTranslator = employees.GetValueOrDefault(l.FromTranslatorId, "TR"),
                toTranslator = employees.GetValueOrDefault(l.ToTranslatorId, "TR"),
                transferredBy = employees.GetValueOrDefault(l.TransferredById, "PM"),
                preservedLoggedHours = l.PreservedLoggedHours,
                reason = l.Reason,
                transferredAt = l.TransferredAt
            }));
        }

        private sealed class TranslatorMistakeRow
        {
            public int TranslatorId { get; set; }
            public string Initials { get; set; } = string.Empty;
            public int TotalActivities { get; set; }
            public int TotalProjects { get; set; }
            public int TotalDefects { get; set; }
            public int OpenDefects { get; set; }
            public int ResolvedDefects { get; set; }
            public int CriticalDefects { get; set; }
            public int MajorDefects { get; set; }
            public int MinorDefects { get; set; }
            public int WeightedMistakeScore { get; set; }
            public string TopErrorCategory { get; set; } = "None";
            public string? LastDefectAt { get; set; }
            public bool NeedsCoaching { get; set; }
            public string CoachingPriority { get; set; } = "Good";
            public string CoachingReason { get; set; } = string.Empty;
        }
    }
}
