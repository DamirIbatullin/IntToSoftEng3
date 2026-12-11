// Services/AutomationsService.cs
using Microsoft.EntityFrameworkCore;
using EasyLang.Data;
using EasyLang.Models;

namespace EasyLang.Services
{
    public class ActivityWorkloadResult
    {
        public int ActivityId { get; set; }
        public int ProjectId { get; set; }
        public decimal BaseProgressPercentage { get; set; }
        public decimal CorrectionSetbackPercentage { get; set; }
        public decimal EffectiveProgressPercentage { get; set; }
        public decimal RemainingPercentage { get; set; }
        public decimal RemainingHoursEstimate { get; set; }
        public int OpenDefectsCount { get; set; }
        public string ActivityStatus { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
    }

    public class DelayDetectionItem
    {
        public int ActivityId { get; set; }
        public int ProjectId { get; set; }
        public long ProjectNumber { get; set; }
        public string ProjectName { get; set; } = string.Empty;
        public string ActivityName { get; set; } = string.Empty;
        public int TranslatorId { get; set; }
        public string TranslatorInitials { get; set; } = string.Empty;
        public string? TranslatorFullName { get; set; }
        public string ActivityStatus { get; set; } = string.Empty;
        public decimal PlannedHours { get; set; }
        public decimal LoggedHours { get; set; }
        public decimal CurrentRemainingHours { get; set; }
        public decimal PreviousExpectedHours { get; set; }
        public decimal CurrentExpectedHours { get; set; }
        public decimal DeltaHours { get; set; }
        public decimal WeekOverWeekGrowthPct { get; set; }
        public decimal BudgetConsumedPct { get; set; }
        public decimal RiskThresholdPct { get; set; }
        public string ThresholdBand { get; set; } = "Stable";
        public string Severity { get; set; } = "None";
        public bool IsRising { get; set; }
        public bool IsAlreadyDelayed { get; set; }
        public bool IsAboutToDelay { get; set; }
        public bool IsFlagged { get; set; }
        public string DelayState { get; set; } = "On Track";
        public int DaysOverdue { get; set; }
        public int? DaysUntilDue { get; set; }
        public string DelaySummary { get; set; } = string.Empty;
        public int WeeklyEstimationsCount { get; set; }
        public string? DueDate { get; set; }
    }

    public class AutomationsService
    {
        private readonly AppDbContext _context;
        private readonly ILogger<AutomationsService> _logger;

        public AutomationsService(AppDbContext context, ILogger<AutomationsService> logger)
        {
            _context = context;
            _logger = logger;
        }

        // =========================================================================
        // STORY #9: Dynamic Remaining Workload Recalculation
        // Formula: Recalculate remaining % and hours based on correction volume
        // =========================================================================
        public async Task<ActivityWorkloadResult> RecalculateActivityWorkloadAsync(int activityId)
        {
            var activity = await _context.Activities.FindAsync(activityId);
            if (activity == null)
            {
                throw new KeyNotFoundException($"Activity with ID {activityId} not found.");
            }

            var project = await _context.Projects.FindAsync(activity.ProjectId);

            // 1. Calculate Base Logged Progress from DailyWorkRecord
            var dailyLogs = await _context.DailyWorkRecords
                .Where(d => d.ActivityId == activityId)
                .ToListAsync();

            decimal baseProgress = dailyLogs.Any()
                ? Math.Min(100.00m, Math.Round(dailyLogs.Sum(d => d.ProgressPercentage), 2))
                : 0.00m;

            // 2. Fetch Open Defects for this activity
            var openDefects = await _context.TranslationDefects
                .Where(d => d.ActivityId == activityId && !d.IsResolved)
                .ToListAsync();

            int openCount = openDefects.Count;
            decimal defectSetback = 0.00m;

            // Weight calculation per defect severity (Story #9 task 1)
            foreach (var defect in openDefects)
            {
                switch (defect.Severity?.Trim().ToLowerInvariant())
                {
                    case "critical":
                        defectSetback += 20.00m;
                        break;
                    case "major":
                        defectSetback += 10.00m;
                        break;
                    case "minor":
                        defectSetback += 5.00m;
                        break;
                    default:
                        defectSetback += 7.50m;
                        break;
                }
            }

            // If status is "Revision Requested", guarantee a minimum rejection setback of 15%
            bool isRevisionRequested = string.Equals(activity.Status, "Revision Requested", StringComparison.OrdinalIgnoreCase);
            if (isRevisionRequested && defectSetback < 15.00m)
            {
                defectSetback = Math.Max(defectSetback, 15.00m);
            }

            // If activity is Completed or Approved with 0 open defects, setback is 0
            bool isApprovedOrCompleted = string.Equals(activity.Status, "Approved", StringComparison.OrdinalIgnoreCase) ||
                                         string.Equals(activity.Status, "Completed", StringComparison.OrdinalIgnoreCase);

            if (isApprovedOrCompleted && openCount == 0)
            {
                defectSetback = 0.00m;
            }

            // Setback cannot exceed base translated progress
            decimal finalSetback = Math.Min(baseProgress, defectSetback);

            // Effective progress drops by the correction setback
            decimal effectiveProgress = Math.Max(0.00m, Math.Round(baseProgress - finalSetback, 2));

            // Total remaining workload percentage increases instantly reflecting setback
            decimal remainingPercentage = Math.Min(100.00m, Math.Max(0.00m, Math.Round(100.00m - effectiveProgress, 2)));

            // Recalculate remaining hours estimate based on planned hours and remaining %
            decimal plannedHours = activity.PlannedHours > 0 ? activity.PlannedHours : 28.0m;
            decimal remainingHours = Math.Round(plannedHours * (remainingPercentage / 100.00m) * 2.0m, MidpointRounding.AwayFromZero) / 2.0m;

            // Persist recalculated values onto Activity
            activity.CorrectionSetbackPercentage = finalSetback;
            activity.EffectiveProgress = effectiveProgress;
            activity.RemainingHoursEstimate = remainingHours;

            await _context.SaveChangesAsync();

            // Synchronize parent project status as well (Story #11)
            await SynchronizeSingleProjectStatusAsync(activity.ProjectId);

            string message = finalSetback > 0
                ? $"Correction setback of +{finalSetback:F2}% applied ({openCount} open defect(s)). Remaining workload increased to {remainingPercentage:F2}% ({remainingHours:F1} hrs)."
                : $"Workload recalculated: {effectiveProgress:F2}% completed, {remainingPercentage:F2}% remaining ({remainingHours:F1} hrs).";

            _logger.LogInformation("Story #9 Recalculation for Activity {Id}: {Message}", activityId, message);

            return new ActivityWorkloadResult
            {
                ActivityId = activity.Id,
                ProjectId = activity.ProjectId,
                BaseProgressPercentage = baseProgress,
                CorrectionSetbackPercentage = finalSetback,
                EffectiveProgressPercentage = effectiveProgress,
                RemainingPercentage = remainingPercentage,
                RemainingHoursEstimate = remainingHours,
                OpenDefectsCount = openCount,
                ActivityStatus = activity.Status ?? "Pending Start",
                Message = message
            };
        }

        // =========================================================================
        // STORY #10: Missing Entry Automations
        // Background check for missing daily logs and weekly estimates
        // =========================================================================
        public async Task<int> RunMissingLogsCheckAsync()
        {
            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            var todayUtcStart = DateTime.UtcNow.Date;
            int newAlertsCount = 0;

            // 1. Fetch active activities
            var activeActivities = await _context.Activities
                .Where(a => a.Status != "Approved" && a.Status != "Completed")
                .ToListAsync();

            if (!activeActivities.Any()) return 0;

            var activityIds = activeActivities.Select(a => a.Id).ToList();
            var projectIds = activeActivities.Select(a => a.ProjectId).Distinct().ToList();

            var projects = await _context.Projects
                .Where(p => projectIds.Contains(p.Id))
                .ToDictionaryAsync(p => p.Id, p => p);

            // Fetch logs submitted today
            var todaysLogs = await _context.DailyWorkRecords
                .Where(d => activityIds.Contains(d.ActivityId) && d.LogDate == today)
                .ToListAsync();

            var todaysLoggedActivityIds = todaysLogs.Select(d => d.ActivityId).ToHashSet();

            // Fetch weekly estimations submitted this week (last 6 days)
            var weekAgo = today.AddDays(-6);
            var recentEstimations = await _context.WeeklyEstimations
                .Where(w => activityIds.Contains(w.ActivityId) && w.SubmissionDate >= weekAgo)
                .ToListAsync();

            var recentlyEstimatedActivityIds = recentEstimations.Select(w => w.ActivityId).ToHashSet();

            // Fetch translator employees to ensure alerts are only dispatched to actual Translators
            var translatorIds = activeActivities.Select(a => a.TranslatorId).Distinct().ToList();
            var translatorEmployees = await _context.Employees
                .Where(e => translatorIds.Contains(e.Id))
                .ToDictionaryAsync(e => e.Id, e => e);

            // Fetch un-dismissed alerts created today to prevent duplicates
            var existingAlerts = await _context.AlertNotifications
                .Where(a => !a.IsDismissed && a.CreatedAt >= todayUtcStart)
                .ToListAsync();

            foreach (var activity in activeActivities)
            {
                if (!projects.TryGetValue(activity.ProjectId, out var project))
                {
                    continue;
                }

                // Never alert for projects that are already completed
                if (project.HealthStatus == "Completed")
                {
                    continue;
                }

                string projectName = project.Name ?? $"Project #{activity.ProjectId}";

                translatorEmployees.TryGetValue(activity.TranslatorId, out var translator);
                bool isActualTranslator = translator != null && translator.Role == "Translator";

                if (!isActualTranslator || activity.TranslatorId <= 0)
                {
                    continue;
                }

                // A. Check for Missing Daily Progress Log (ONLY for assigned translators)
                bool hasLoggedToday = todaysLoggedActivityIds.Contains(activity.Id);
                if (!hasLoggedToday)
                {
                    bool alertAlreadySent = existingAlerts.Any(a =>
                        a.UserId == activity.TranslatorId &&
                        a.ActivityId == activity.Id &&
                        a.AlertType == "MissingDailyLog" &&
                        a.CreatedAt >= todayUtcStart);

                    if (!alertAlreadySent)
                    {
                        var alert = new AlertNotification
                        {
                            UserId = activity.TranslatorId,
                            ProjectId = activity.ProjectId,
                            ActivityId = activity.Id,
                            AlertType = "MissingDailyLog",
                            Severity = "Warning",
                            Title = $"Missing Daily Progress Log: {projectName}",
                            Message = $"You haven't logged your daily translation progress for '{projectName}' today. Please record today's work to keep project health metrics current.",
                            IsDismissed = false,
                            CreatedAt = DateTime.UtcNow
                        };

                        _context.AlertNotifications.Add(alert);
                        existingAlerts.Add(alert);
                        newAlertsCount++;
                    }
                }
                else if (hasLoggedToday)
                {
                    // If user logged today, auto-dismiss any pending MissingDailyLog alert for this activity
                    var pendingAlerts = await _context.AlertNotifications
                        .Where(a => a.ActivityId == activity.Id && a.AlertType == "MissingDailyLog" && !a.IsDismissed)
                        .ToListAsync();

                    foreach (var a in pendingAlerts)
                    {
                        a.IsDismissed = true;
                    }
                }

                // B. Check for Missing Weekly Estimation (Thursdays, Fridays, or when estimation is older than 6 days) - ONLY for translators
                var dayOfWeek = DateTime.UtcNow.DayOfWeek;
                bool isEstimationTime = (dayOfWeek == DayOfWeek.Thursday || dayOfWeek == DayOfWeek.Friday || dayOfWeek == DayOfWeek.Saturday);

                bool hasRecentEstimation = recentlyEstimatedActivityIds.Contains(activity.Id);
                if (isEstimationTime && !hasRecentEstimation && isActualTranslator)
                {
                    bool alertAlreadySent = existingAlerts.Any(a =>
                        a.UserId == activity.TranslatorId &&
                        a.ActivityId == activity.Id &&
                        a.AlertType == "MissingWeeklyEstimation" &&
                        a.CreatedAt >= todayUtcStart);

                    if (!alertAlreadySent)
                    {
                        var alert = new AlertNotification
                        {
                            UserId = activity.TranslatorId,
                            ProjectId = activity.ProjectId,
                            ActivityId = activity.Id,
                            AlertType = "MissingWeeklyEstimation",
                            Severity = "Urgent",
                            Title = $"Weekly Estimation Due: {projectName}",
                            Message = $"Weekly remaining hours estimation & deliverable file submission for '{projectName}' are due. Please submit your weekly review package.",
                            IsDismissed = false,
                            CreatedAt = DateTime.UtcNow
                        };

                        _context.AlertNotifications.Add(alert);
                        existingAlerts.Add(alert);
                        newAlertsCount++;
                    }
                }
                else if (hasRecentEstimation)
                {
                    // Auto-dismiss pending weekly estimation alerts if submitted
                    var pendingAlerts = await _context.AlertNotifications
                        .Where(a => a.ActivityId == activity.Id && a.AlertType == "MissingWeeklyEstimation" && !a.IsDismissed)
                        .ToListAsync();

                    foreach (var a in pendingAlerts)
                    {
                        a.IsDismissed = true;
                    }
                }
            }

            if (newAlertsCount > 0 || _context.ChangeTracker.HasChanges())
            {
                await _context.SaveChangesAsync();
            }

            _logger.LogInformation("Story #10 Automation Check: Generated {Count} new missing entry alerts.", newAlertsCount);
            return newAlertsCount;
        }

        // =========================================================================
        // STORY #11: Automated Project Status
        // Velocity calculation service comparing logged rate vs. remaining calendar days
        // =========================================================================
        public async Task<int> SynchronizeAllProjectStatusesAsync()
        {
            var projects = await _context.Projects.ToListAsync();
            int updatedCount = 0;

            foreach (var p in projects)
            {
                bool updated = await ComputeAndSyncProjectStatusAsync(p);
                if (updated) updatedCount++;
            }

            if (updatedCount > 0)
            {
                await _context.SaveChangesAsync();
            }

            _logger.LogInformation("Story #11 Status Sync: Synchronized health statuses for {Count} projects.", updatedCount);
            return updatedCount;
        }

        public async Task<bool> SynchronizeSingleProjectStatusAsync(int projectId)
        {
            var project = await _context.Projects.FindAsync(projectId);
            if (project == null) return false;

            bool updated = await ComputeAndSyncProjectStatusAsync(project);
            if (updated)
            {
                await _context.SaveChangesAsync();
            }
            return updated;
        }

        private async Task<bool> ComputeAndSyncProjectStatusAsync(Project project)
        {
            var activities = await _context.Activities
                .Where(a => a.ProjectId == project.Id)
                .ToListAsync();

            if (!activities.Any()) return false;

            var primaryActivity = activities
                .OrderByDescending(a => a.LastSubmittedAt.HasValue)
                .ThenByDescending(a => a.Status == "Revision Requested" || a.Status == "In Review" || a.Status == "Approved")
                .FirstOrDefault() ?? activities.First();

            // Get all daily logs for this activity
            var dailyLogs = await _context.DailyWorkRecords
                .Where(d => d.ActivityId == primaryActivity.Id)
                .OrderBy(d => d.LogDate)
                .ToListAsync();

            decimal baseProgress = dailyLogs.Any()
                ? Math.Min(100.00m, Math.Round(dailyLogs.Sum(d => d.ProgressPercentage), 2))
                : 0.00m;

            // Factor in Story #9 correction setback
            decimal setback = primaryActivity.CorrectionSetbackPercentage ?? 0m;
            decimal effectiveProgress = primaryActivity.EffectiveProgress ?? Math.Max(0m, baseProgress - setback);

            // Remaining workload percent
            decimal remainingWorkloadPercent = Math.Max(0.00m, 100.00m - effectiveProgress);

            // Determine Target Due Date (fall back to CreatedAt if DueDate is null)
            DateTime dueDate = project.DueDate?.Date ?? project.CreatedAt?.Date ?? DateTime.UtcNow.Date;
            DateTime todayDate = DateTime.UtcNow.Date;

            int remainingCalendarDays = (int)Math.Ceiling((dueDate - todayDate).TotalDays);
            DateTime createdDate = project.CreatedAt?.Date ?? todayDate.AddDays(-7);
            int elapsedDays = Math.Max(1, (int)(todayDate - createdDate).TotalDays);

            // Actual Velocity (% per day)
            // Evaluates progress over active logged days or elapsed project days
            decimal actualVelocity;
            if (dailyLogs.Any())
            {
                int distinctLoggedDays = dailyLogs.Select(d => d.LogDate).Distinct().Count();
                decimal averagePerLoggedDay = baseProgress / Math.Max(1, distinctLoggedDays);
                decimal progressOverElapsed = baseProgress / elapsedDays;
                // Balanced velocity: 70% logged-day rate, 30% calendar-day rate
                actualVelocity = Math.Round((averagePerLoggedDay * 0.70m) + (progressOverElapsed * 0.30m), 2);
            }
            else
            {
                actualVelocity = 0.00m;
            }

            // Required Velocity (% per day) to finish before DueDate
            decimal requiredVelocity;
            if (remainingCalendarDays > 0)
            {
                requiredVelocity = Math.Round(remainingWorkloadPercent / remainingCalendarDays, 2);
            }
            else
            {
                requiredVelocity = remainingWorkloadPercent; // Overdue / due today
            }

            // Check for open defects count on project
            int openDefectsCount = await _context.TranslationDefects
                .CountAsync(d => d.ProjectId == project.Id && !d.IsResolved);

            // Determine Health Status & Projected Delay
            string healthStatus;
            int projectedDelayDays = 0;

            if (effectiveProgress >= 100.00m || primaryActivity.Status == "Approved" || primaryActivity.Status == "Completed")
            {
                healthStatus = "Completed";
                projectedDelayDays = 0;
            }
            else if (remainingCalendarDays < 0)
            {
                // Due date already passed
                healthStatus = "Delayed";
                projectedDelayDays = Math.Abs(remainingCalendarDays);
            }
            else if (primaryActivity.Status == "Revision Requested" && (openDefectsCount >= 2 || setback >= 15.00m))
            {
                // Serious setback due to review rejection
                healthStatus = "At Risk";
                decimal velocityForCalc = actualVelocity > 0 ? actualVelocity : 10.00m;
                int daysNeeded = (int)Math.Ceiling(remainingWorkloadPercent / velocityForCalc);
                projectedDelayDays = Math.Max(1, daysNeeded - remainingCalendarDays);
            }
            else if (actualVelocity > 0 && actualVelocity < (requiredVelocity * 0.75m))
            {
                // Current pace is significantly lower than required pace
                healthStatus = "At Risk";
                int daysNeeded = (int)Math.Ceiling(remainingWorkloadPercent / actualVelocity);
                projectedDelayDays = Math.Max(1, daysNeeded - remainingCalendarDays);
            }
            else if (remainingCalendarDays <= 3 && remainingWorkloadPercent > 30.00m)
            {
                // 3 days or fewer left with more than 30% work remaining
                healthStatus = "At Risk";
                decimal velocityForCalc = actualVelocity > 0 ? actualVelocity : 12.00m;
                int daysNeeded = (int)Math.Ceiling(remainingWorkloadPercent / velocityForCalc);
                projectedDelayDays = Math.Max(1, daysNeeded - remainingCalendarDays);
            }
            else if (actualVelocity == 0 && elapsedDays >= 2 && remainingWorkloadPercent > 0)
            {
                // Inactive project with no logs after 2+ days
                healthStatus = "At Risk";
                projectedDelayDays = Math.Max(1, (int)Math.Ceiling(remainingWorkloadPercent / 10.00m) - remainingCalendarDays);
            }
            else
            {
                healthStatus = "On Track";
                projectedDelayDays = 0;
            }

            // Update project entity
            project.HealthStatus = healthStatus;
            project.CalculatedVelocity = actualVelocity;
            project.RequiredVelocity = requiredVelocity;
            project.ProjectedDelayDays = projectedDelayDays;
            project.LastStatusSyncAt = DateTime.UtcNow;

            // Story #11 PM Notification: If project is Delayed, alert the Project Manager
            if (healthStatus == "Delayed" && (project.ProjectManagerId > 0))
            {
                bool pmAlertExists = await _context.AlertNotifications.AnyAsync(a =>
                    a.UserId == project.ProjectManagerId &&
                    a.ProjectId == project.Id &&
                    a.AlertType == "ProjectOverdue" &&
                    !a.IsDismissed &&
                    a.CreatedAt >= todayDate);

                if (!pmAlertExists)
                {
                    _context.AlertNotifications.Add(new AlertNotification
                    {
                        UserId = project.ProjectManagerId,
                        ProjectId = project.Id,
                        AlertType = "ProjectOverdue",
                        Severity = "Critical",
                        Title = $"Project Overdue: {project.Name}",
                        Message = $"Project '{project.Name}' is overdue by {projectedDelayDays} day(s) (target due date was {dueDate:dd MMM yyyy}). Please review translator workload and project delivery schedule.",
                        IsDismissed = false,
                        CreatedAt = DateTime.UtcNow
                    });
                }
            }

            return true;
        }

        // =========================================================================
        // STORY #15: Detect Project Delays (Week-over-Week Rising Expected Hours)
        // Compares weekly expected totals (logged + remaining) and flags 60%-80% & >80% thresholds
        // =========================================================================
        public async Task<List<DelayDetectionItem>> DetectWeeklyExpectedHoursDelaysAsync(bool generateAlerts = false)
        {
            var activeActivities = await _context.Activities
                .Where(a => a.Status != "Approved" && a.Status != "Completed")
                .ToListAsync();

            if (!activeActivities.Any()) return new List<DelayDetectionItem>();

            var activityIds = activeActivities.Select(a => a.Id).ToList();
            var projectIds = activeActivities.Select(a => a.ProjectId).Distinct().ToList();
            var translatorIds = activeActivities.Select(a => a.TranslatorId).Distinct().ToList();

            var projects = await _context.Projects
                .Where(p => projectIds.Contains(p.Id))
                .ToDictionaryAsync(p => p.Id, p => p);

            var translators = await _context.Employees
                .Where(e => translatorIds.Contains(e.Id))
                .ToDictionaryAsync(e => e.Id, e => new { e.Initials, e.FullName });

            var allEstimations = await _context.WeeklyEstimations
                .Where(w => activityIds.Contains(w.ActivityId))
                .OrderBy(w => w.SubmissionDate)
                .ThenBy(w => w.CreatedAt)
                .ToListAsync();

            var allLogs = await _context.DailyWorkRecords
                .Where(d => activityIds.Contains(d.ActivityId))
                .OrderBy(d => d.LogDate)
                .ToListAsync();

            var todayUtcStart = DateTime.UtcNow.Date;
            var existingDelayAlerts = generateAlerts
                ? await _context.AlertNotifications
                    .Where(a => a.AlertType == "RisingExpectedHours" && !a.IsDismissed && a.CreatedAt >= todayUtcStart)
                    .ToListAsync()
                : new List<AlertNotification>();

            var results = new List<DelayDetectionItem>();
            bool alertsAdded = false;

            foreach (var activity in activeActivities)
            {
                if (!projects.TryGetValue(activity.ProjectId, out var project)) continue;
                if (project.HealthStatus == "Completed") continue;

                decimal plannedHours = activity.PlannedHours > 0 ? activity.PlannedHours : 28.0m;
                var actLogs = allLogs.Where(l => l.ActivityId == activity.Id).ToList();
                var actEstimations = allEstimations.Where(w => w.ActivityId == activity.Id).ToList();

                decimal totalLoggedHours = Math.Round(actLogs.Sum(l => l.HoursSpent ?? 0m), 2);
                decimal currentRemaining = activity.RemainingHoursEstimate
                    ?? (actEstimations.LastOrDefault()?.RemainingHours ?? plannedHours);
                decimal liveExpectedTotal = Math.Round(totalLoggedHours + currentRemaining, 2);

                decimal previousExpected;
                decimal currentExpected;

                if (actEstimations.Count >= 2)
                {
                    var prevEst = actEstimations[actEstimations.Count - 2];
                    var currEst = actEstimations[actEstimations.Count - 1];

                    decimal prevLogged = actLogs
                        .Where(l => l.LogDate <= prevEst.SubmissionDate)
                        .Sum(l => l.HoursSpent ?? 0m);
                    decimal currLogged = actLogs
                        .Where(l => l.LogDate <= currEst.SubmissionDate)
                        .Sum(l => l.HoursSpent ?? 0m);

                    previousExpected = Math.Round(prevLogged + prevEst.RemainingHours, 2);
                    currentExpected = Math.Round(Math.Max(currLogged + currEst.RemainingHours, liveExpectedTotal), 2);
                }
                else if (actEstimations.Count == 1)
                {
                    var onlyEst = actEstimations[0];
                    decimal estLogged = actLogs
                        .Where(l => l.LogDate <= onlyEst.SubmissionDate)
                        .Sum(l => l.HoursSpent ?? 0m);
                    previousExpected = plannedHours;
                    currentExpected = Math.Round(Math.Max(estLogged + onlyEst.RemainingHours, liveExpectedTotal), 2);
                }
                else
                {
                    previousExpected = plannedHours;
                    currentExpected = liveExpectedTotal;
                }

                decimal deltaHours = Math.Round(currentExpected - previousExpected, 2);
                bool isRising = deltaHours > 0.01m;

                decimal wowGrowthPct = previousExpected > 0
                    ? Math.Round((deltaHours / previousExpected) * 100.0m, 1)
                    : 0m;

                decimal budgetConsumedPct = plannedHours > 0
                    ? Math.Round((totalLoggedHours / plannedHours) * 100.0m, 1)
                    : 0m;

                decimal riskThresholdPct = isRising
                    ? Math.Round(Math.Max(budgetConsumedPct, wowGrowthPct), 1)
                    : 0m;

                string thresholdBand;
                string severity;
                if (isRising && riskThresholdPct > 80.0m)
                {
                    thresholdBand = "Critical (>80%)";
                    severity = "Critical";
                }
                else if (isRising && riskThresholdPct >= 60.0m)
                {
                    thresholdBand = "Warning (60%-80%)";
                    severity = "Warning";
                }
                else if (isRising)
                {
                    thresholdBand = "Rising (<60%)";
                    severity = "Info";
                }
                else
                {
                    thresholdBand = "Stable";
                    severity = "None";
                }

                DateTime? effectiveDueDate = project.DueDate?.Date ?? project.CreatedAt?.Date;
                bool isOverdue = effectiveDueDate.HasValue && todayUtcStart > effectiveDueDate.Value;
                bool isAlreadyDelayed = isOverdue || string.Equals(project.HealthStatus, "Delayed", StringComparison.OrdinalIgnoreCase);
                int daysOverdue = isOverdue
                    ? Math.Max(1, (int)(todayUtcStart - effectiveDueDate!.Value).TotalDays)
                    : (isAlreadyDelayed ? Math.Max(1, project.ProjectedDelayDays ?? 1) : 0);
                int? daysUntilDue = effectiveDueDate.HasValue && effectiveDueDate.Value >= todayUtcStart
                    ? (int)(effectiveDueDate.Value - todayUtcStart).TotalDays
                    : null;
                bool isAboutToDelay = !isAlreadyDelayed && isRising;
                bool isFlagged = isAlreadyDelayed || isAboutToDelay;

                string delayState = isAlreadyDelayed
                    ? "Already Delayed"
                    : (isAboutToDelay ? "About to be Delayed" : "On Track");

                string delaySummary;
                if (isAlreadyDelayed)
                {
                    delaySummary = daysOverdue > 0
                        ? $"Past due date by {daysOverdue} day{(daysOverdue == 1 ? "" : "s")}"
                        : "Past project deadline";
                }
                else if (isAboutToDelay)
                {
                    if (daysUntilDue.HasValue && daysUntilDue.Value == 0)
                    {
                        delaySummary = "Due today with unfinished work";
                    }
                    else if (daysUntilDue.HasValue && daysUntilDue.Value <= 3)
                    {
                        delaySummary = $"Due in {daysUntilDue.Value} day{(daysUntilDue.Value == 1 ? "" : "s")} — workload rising";
                    }
                    else if (currentExpected > plannedHours)
                    {
                        delaySummary = "Taking longer than originally planned";
                    }
                    else
                    {
                        delaySummary = "Workload pace is falling behind";
                    }
                }
                else
                {
                    delaySummary = "On schedule";
                }

                translators.TryGetValue(activity.TranslatorId, out var trInfo);

                var item = new DelayDetectionItem
                {
                    ActivityId = activity.Id,
                    ProjectId = project.Id,
                    ProjectNumber = project.ProjectNumber,
                    ProjectName = project.Name ?? $"Project #{project.Id}",
                    ActivityName = activity.Name ?? "Translation Activity",
                    TranslatorId = activity.TranslatorId,
                    TranslatorInitials = trInfo?.Initials ?? "TR",
                    TranslatorFullName = trInfo?.FullName,
                    ActivityStatus = activity.Status ?? "Pending Start",
                    PlannedHours = plannedHours,
                    LoggedHours = totalLoggedHours,
                    CurrentRemainingHours = Math.Round(currentRemaining, 2),
                    PreviousExpectedHours = previousExpected,
                    CurrentExpectedHours = currentExpected,
                    DeltaHours = deltaHours,
                    WeekOverWeekGrowthPct = wowGrowthPct,
                    BudgetConsumedPct = budgetConsumedPct,
                    RiskThresholdPct = riskThresholdPct,
                    ThresholdBand = thresholdBand,
                    Severity = severity,
                    IsRising = isRising,
                    IsAlreadyDelayed = isAlreadyDelayed,
                    IsAboutToDelay = isAboutToDelay,
                    IsFlagged = isFlagged,
                    DelayState = delayState,
                    DaysOverdue = daysOverdue,
                    DaysUntilDue = daysUntilDue,
                    DelaySummary = delaySummary,
                    WeeklyEstimationsCount = actEstimations.Count,
                    DueDate = effectiveDueDate?.ToString("yyyy-MM-dd")
                };

                results.Add(item);

                if (generateAlerts && isRising && (severity == "Warning" || severity == "Critical") && project.ProjectManagerId > 0)
                {
                    bool exists = existingDelayAlerts.Any(a =>
                        a.UserId == project.ProjectManagerId &&
                        a.ActivityId == activity.Id);

                    if (!exists)
                    {
                        var alert = new AlertNotification
                        {
                            UserId = project.ProjectManagerId,
                            ProjectId = project.Id,
                            ActivityId = activity.Id,
                            AlertType = "RisingExpectedHours",
                            Severity = severity,
                            Title = $"Delay Risk ({delayState}): {project.Name}",
                            Message = $"Activity '{activity.Name}' ({item.TranslatorInitials}) is flagged: {delaySummary}. Remaining work: {Math.Round(currentRemaining, 1):F1}h.",
                            IsDismissed = false,
                            CreatedAt = DateTime.UtcNow
                        };
                        _context.AlertNotifications.Add(alert);
                        existingDelayAlerts.Add(alert);
                        alertsAdded = true;
                    }
                }
            }

            if (alertsAdded)
            {
                await _context.SaveChangesAsync();
            }

            return results
                .OrderByDescending(r => r.IsAlreadyDelayed)
                .ThenByDescending(r => r.IsAboutToDelay)
                .ThenByDescending(r => r.DaysOverdue)
                .ThenBy(r => r.DaysUntilDue ?? int.MaxValue)
                .ThenByDescending(r => r.RiskThresholdPct)
                .ThenByDescending(r => r.DeltaHours)
                .ToList();
        }
    }
}
