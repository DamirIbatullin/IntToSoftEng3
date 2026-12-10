using System.Security.Claims;
using System.Text;
using EasyLang.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EasyLang.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class BillingController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IConfiguration _configuration;

        public BillingController(AppDbContext context, IConfiguration configuration)
        {
            _context = context;
            _configuration = configuration;
        }

        private bool IsBillingAuthorized(string? role)
        {
            return role == "Department Manager" ||
                   role == "Project Manager" ||
                   role == "Manager" ||
                   role == "Admin";
        }

        [Authorize]
        [HttpGet("export")]
        public async Task<IActionResult> ExportBillingData(
            [FromQuery] string? startDate = null,
            [FromQuery] string? endDate = null,
            [FromQuery] int? projectId = null,
            [FromQuery] string format = "json")
        {
            var userRole = User.FindFirst(ClaimTypes.Role)?.Value;
            if (!IsBillingAuthorized(userRole))
            {
                return Forbid();
            }

            var generatedBy = User.FindFirst(ClaimTypes.Name)?.Value ?? "Department Manager";
            return await BuildBillingExportResponseAsync(startDate, endDate, projectId, format, generatedBy);
        }

        /// <summary>
        /// Secure machine-to-machine export endpoint for external invoicing software.
        /// Accepts either a valid X-Billing-Api-Key header or a Department/Project Manager JWT Bearer token.
        /// </summary>
        [AllowAnonymous]
        [HttpGet("external-invoice-feed")]
        public async Task<IActionResult> ExternalInvoiceFeed(
            [FromQuery] string? startDate = null,
            [FromQuery] string? endDate = null,
            [FromQuery] int? projectId = null,
            [FromQuery] string format = "json")
        {
            bool isAuthorized = false;
            string generatedBy = "ExternalInvoiceSystem";

            if (User.Identity?.IsAuthenticated == true)
            {
                var role = User.FindFirst(ClaimTypes.Role)?.Value;
                if (IsBillingAuthorized(role))
                {
                    isAuthorized = true;
                    generatedBy = User.FindFirst(ClaimTypes.Name)?.Value ?? "Manager";
                }
            }

            if (!isAuthorized && Request.Headers.TryGetValue("X-Billing-Api-Key", out var providedKey))
            {
                var configuredKey = _configuration["Billing:ApiKey"] ?? "easylang-invoice-sync-2026";
                if (!string.IsNullOrWhiteSpace(providedKey) && string.Equals(providedKey.ToString(), configuredKey, StringComparison.Ordinal))
                {
                    isAuthorized = true;
                }
            }

            if (!isAuthorized)
            {
                return Unauthorized(new { error = "Valid Department Manager JWT or X-Billing-Api-Key header is required." });
            }

            return await BuildBillingExportResponseAsync(startDate, endDate, projectId, format, generatedBy);
        }

        private async Task<IActionResult> BuildBillingExportResponseAsync(
            string? startDate,
            string? endDate,
            int? projectId,
            string format,
            string generatedBy)
        {
            DateOnly? parsedStart = null;
            DateOnly? parsedEnd = null;

            if (!string.IsNullOrWhiteSpace(startDate) && DateOnly.TryParse(startDate, out var s))
            {
                parsedStart = s;
            }
            if (!string.IsNullOrWhiteSpace(endDate) && DateOnly.TryParse(endDate, out var e))
            {
                parsedEnd = e;
            }

            var projectsQuery = _context.Projects.AsQueryable();
            if (projectId.HasValue)
            {
                projectsQuery = projectsQuery.Where(p => p.Id == projectId.Value);
            }

            var projects = await projectsQuery
                .OrderBy(p => p.ProjectNumber)
                .ToListAsync();

            var projectIds = projects.Select(p => p.Id).ToList();
            var activities = await _context.Activities
                .Where(a => projectIds.Contains(a.ProjectId))
                .ToListAsync();

            var activityIds = activities.Select(a => a.Id).ToList();
            var logsQuery = _context.DailyWorkRecords
                .Where(d => activityIds.Contains(d.ActivityId));

            if (parsedStart.HasValue)
            {
                logsQuery = logsQuery.Where(d => d.LogDate >= parsedStart.Value);
            }
            if (parsedEnd.HasValue)
            {
                logsQuery = logsQuery.Where(d => d.LogDate <= parsedEnd.Value);
            }

            var logs = await logsQuery.ToListAsync();
            var employees = await _context.Employees.ToDictionaryAsync(emp => emp.Id, emp => emp);

            var activityToProject = activities.ToDictionary(a => a.Id, a => a.ProjectId);

            var projectPayloads = projects.Select(p =>
            {
                var projActivities = activities.Where(a => a.ProjectId == p.Id).ToList();
                var projActivityIds = projActivities.Select(a => a.Id).ToHashSet();
                var projLogs = logs.Where(l => projActivityIds.Contains(l.ActivityId)).ToList();

                decimal totalHoursLogged = Math.Round(projLogs.Sum(l => l.HoursSpent ?? 0m), 2);
                decimal totalPagesTranslated = Math.Round(projLogs.Sum(l => l.PagesTranslated ?? 0m), 2);
                decimal totalPlannedHours = Math.Round(projActivities.Sum(a => a.PlannedHours > 0 ? a.PlannedHours : 28.0m), 2);

                // Breakdown by historical translator (preserves billing even after Story #16 task transfers)
                var translatorBreakdown = projLogs
                    .GroupBy(l => l.TranslatorId)
                    .Select(g =>
                    {
                        employees.TryGetValue(g.Key, out var emp);
                        return new
                        {
                            translatorId = g.Key,
                            initials = emp?.Initials ?? "TR",
                            fullName = emp?.FullName ?? emp?.Initials ?? "Translator",
                            hoursLogged = Math.Round(g.Sum(x => x.HoursSpent ?? 0m), 2),
                            pagesTranslated = Math.Round(g.Sum(x => x.PagesTranslated ?? 0m), 2),
                            logEntries = g.Count()
                        };
                    })
                    .OrderByDescending(t => t.hoursLogged)
                    .ToList();

                return new
                {
                    projectId = p.Id,
                    projectNumber = p.ProjectNumber,
                    projectName = p.Name,
                    clientReference = $"CLIENT-{p.ProjectNumber}",
                    healthStatus = p.HealthStatus ?? "On Track",
                    complexityLevel = p.ComplexityLevel ?? "Medium",
                    dueDate = p.DueDate?.ToString("yyyy-MM-dd"),
                    plannedHours = totalPlannedHours,
                    totalBillableHours = totalHoursLogged,
                    totalPagesTranslated = totalPagesTranslated,
                    logEntriesCount = projLogs.Count,
                    billableVarianceHours = Math.Round(totalHoursLogged - totalPlannedHours, 2),
                    translatorBreakdown
                };
            }).ToList();

            if (string.Equals(format, "csv", StringComparison.OrdinalIgnoreCase))
            {
                var csv = new StringBuilder();
                csv.AppendLine("ProjectNumber,ProjectName,ClientReference,HealthStatus,DueDate,PlannedHours,TotalBillableHours,TotalPagesTranslated,BillableVarianceHours,LogEntriesCount,Translators");

                foreach (var item in projectPayloads)
                {
                    string safeName = $"\"{(item.projectName ?? "").Replace("\"", "\"\"")}\"";
                    string translatorsStr = $"\"{string.Join("; ", item.translatorBreakdown.Select(t => $"{t.initials}: {t.hoursLogged:F2}h"))}\"";
                    csv.AppendLine($"{item.projectNumber},{safeName},{item.clientReference},{item.healthStatus},{item.dueDate ?? ""},{item.plannedHours:F2},{item.totalBillableHours:F2},{item.totalPagesTranslated:F2},{item.billableVarianceHours:F2},{item.logEntriesCount},{translatorsStr}");
                }

                var bytes = Encoding.UTF8.GetBytes(csv.ToString());
                var fileName = $"easylang-billing-export-{DateTime.UtcNow:yyyy-MM-dd}.csv";
                return File(bytes, "text/csv; charset=utf-8", fileName);
            }

            var batchId = $"EL-BILL-{DateTime.UtcNow:yyyyMMdd-HHmmss}";
            return Ok(new
            {
                invoiceBatchId = batchId,
                schemaVersion = "1.0",
                generatedAtUtc = DateTime.UtcNow,
                generatedBy,
                period = new
                {
                    startDate = parsedStart?.ToString("yyyy-MM-dd"),
                    endDate = parsedEnd?.ToString("yyyy-MM-dd")
                },
                summary = new
                {
                    totalProjects = projectPayloads.Count,
                    projectsWithBillableHours = projectPayloads.Count(p => p.totalBillableHours > 0),
                    totalBillableHours = Math.Round(projectPayloads.Sum(p => p.totalBillableHours), 2),
                    totalPlannedHours = Math.Round(projectPayloads.Sum(p => p.plannedHours), 2),
                    totalPagesTranslated = Math.Round(projectPayloads.Sum(p => p.totalPagesTranslated), 2),
                    totalLogEntries = projectPayloads.Sum(p => p.logEntriesCount)
                },
                projects = projectPayloads
            });
        }
    }
}
