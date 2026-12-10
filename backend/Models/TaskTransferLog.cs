using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EasyLang.Models
{
    [Table("TaskTransferLog")]
    public class TaskTransferLog
    {
        [Key]
        [Column("id")]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }

        [Required]
        [Column("activity_id")]
        public int ActivityId { get; set; }

        [Required]
        [Column("project_id")]
        public int ProjectId { get; set; }

        [Required]
        [Column("from_translator_id")]
        public int FromTranslatorId { get; set; }

        [Required]
        [Column("to_translator_id")]
        public int ToTranslatorId { get; set; }

        [Required]
        [Column("transferred_by_id")]
        public int TransferredById { get; set; }

        [Column("preserved_logged_hours")]
        public decimal PreservedLoggedHours { get; set; }

        [Column("reason")]
        public string? Reason { get; set; }

        [Column("transferred_at")]
        public DateTime TransferredAt { get; set; } = DateTime.UtcNow;
    }
}
