using Npgsql;

namespace MokshaHarvest.Infrastructure.Persistence;

public static class PostgresConnectionHelper
{
    public static string Normalize(string rawConnectionString)
    {
        var trimmed = rawConnectionString.Trim();
        if (!trimmed.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase) &&
            !trimmed.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase))
        {
            return trimmed;
        }

        var uri = new Uri(trimmed);
        var userInfo = uri.UserInfo.Split(':', 2);
        var username = Uri.UnescapeDataString(userInfo[0]);
        var password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : string.Empty;
        var database = uri.AbsolutePath.TrimStart('/');

        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.Port > 0 ? uri.Port : 5432,
            Database = database,
            Username = username,
            Password = password,
            SslMode = SslMode.Require
        };

        var query = uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries);
        foreach (var pair in query)
        {
            var kv = pair.Split('=', 2);
            if (kv.Length != 2) continue;
            var key = kv[0].ToLowerInvariant();
            var val = Uri.UnescapeDataString(kv[1]).ToLowerInvariant();
            if (key == "sslmode")
            {
                builder.SslMode = val switch
                {
                    "disable" => SslMode.Disable,
                    "allow" => SslMode.Allow,
                    "prefer" => SslMode.Prefer,
                    "verify-ca" => SslMode.VerifyCA,
                    "verify-full" => SslMode.VerifyFull,
                    _ => SslMode.Require
                };
            }
            else if (key == "channel_binding")
            {
                builder.ChannelBinding = val switch
                {
                    "disable" => ChannelBinding.Disable,
                    "require" => ChannelBinding.Require,
                    _ => ChannelBinding.Prefer
                };
            }
        }

        return builder.ConnectionString;
    }
}
