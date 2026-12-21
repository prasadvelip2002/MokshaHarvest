using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using MokshaHarvest.Application.Interfaces;
using MokshaHarvest.Domain.Entities;
using MokshaHarvest.Domain.Enums;

namespace MokshaHarvest.Infrastructure.Services;

public class SmtpEmailService : IEmailService
{
    private readonly IConfiguration _config;
    private readonly IAppDbContext _db;
    private readonly ILogger<SmtpEmailService> _logger;

    public SmtpEmailService(IConfiguration config, IAppDbContext db, ILogger<SmtpEmailService> logger)
    {
        _config = config;
        _db = db;
        _logger = logger;
    }

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(_config["Email:Host"]) &&
        !string.IsNullOrWhiteSpace(_config["Email:Username"]) &&
        !string.IsNullOrWhiteSpace(_config["Email:Password"]);

    public async Task SendEmailAsync(string toEmail, string subject, string htmlBody, Guid? orderId = null, Guid? userId = null, CancellationToken ct = default)
    {
        var notification = new Notification
        {
            OrderId = orderId,
            UserId = userId,
            Channel = NotificationChannel.Email,
            TemplateKey = "transactional_email",
            Recipient = toEmail,
            Subject = subject,
            MessageBody = htmlBody
        };

        if (!IsConfigured)
        {
            notification.Status = NotificationStatus.Sent;
            notification.SentAtUtc = DateTime.UtcNow;
            _logger.LogInformation("[Email Dev Adapter] Subject: {Subject} -> {Recipient}", subject, toEmail);
        }
        else
        {
            try
            {
                var host = _config["Email:Host"]!;
                var port = int.TryParse(_config["Email:Port"], out var p) ? p : 587;
                var username = _config["Email:Username"]!;
                var password = _config["Email:Password"]!;
                var fromAddress = _config["Email:FromAddress"] ?? username;

                using var client = new SmtpClient(host, port)
                {
                    EnableSsl = true,
                    Credentials = new NetworkCredential(username, password)
                };

                using var mail = new MailMessage(fromAddress, toEmail, subject, htmlBody)
                {
                    IsBodyHtml = true
                };

                await client.SendMailAsync(mail, ct);
                notification.Status = NotificationStatus.Sent;
                notification.SentAtUtc = DateTime.UtcNow;
            }
            catch (Exception ex)
            {
                notification.Status = NotificationStatus.Failed;
                notification.ErrorMessage = ex.Message;
                _logger.LogError(ex, "SMTP email delivery failed for {Recipient}", toEmail);
            }
        }

        _db.Notifications.Add(notification);
        await _db.SaveChangesAsync(ct);
    }
}
