namespace MokshaHarvest.Domain.Exceptions;

public class DomainException : Exception
{
    public string Code { get; }
    public int StatusCode { get; }

    public DomainException(string message, string code = "domain_error", int statusCode = 400)
        : base(message)
    {
        Code = code;
        StatusCode = statusCode;
    }
}

public sealed class NotFoundException : DomainException
{
    public NotFoundException(string message, string code = "not_found")
        : base(message, code, 404) { }
}

public sealed class ConflictException : DomainException
{
    public ConflictException(string message, string code = "conflict")
        : base(message, code, 409) { }
}

public sealed class UnauthorizedDomainException : DomainException
{
    public UnauthorizedDomainException(string message, string code = "unauthorized")
        : base(message, code, 401) { }
}

public sealed class ForbiddenDomainException : DomainException
{
    public ForbiddenDomainException(string message, string code = "forbidden")
        : base(message, code, 403) { }
}
