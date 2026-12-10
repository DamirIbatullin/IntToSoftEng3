// Data/AppDbContext.cs
using Microsoft.EntityFrameworkCore;
using EasyLang.Models;

namespace EasyLang.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

        public DbSet<Employee> Employees { get; set; }
        public DbSet<Project> Projects { get; set; }
        public DbSet<Activity> Activities { get; set; }
        public DbSet<DailyWorkRecord> DailyWorkRecords { get; set; }
        public DbSet<WeeklyEstimation> WeeklyEstimations { get; set; }
        public DbSet<TranslationDefect> TranslationDefects { get; set; }
        public DbSet<AlertNotification> AlertNotifications { get; set; }
        public DbSet<TaskTransferLog> TaskTransferLogs { get; set; }
    }
}
