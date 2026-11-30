using LabPat.Application.Features.TiposExame;
using LabPat.Domain.Entities;
using LabPat.Domain.Enums;
using LabPat.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace LabPat.Infrastructure.Seeding;

public static class DbSeeder
{
    /// <summary>
    /// Cria a conta de administrador do sistema a partir da configuração (seção "Admin"),
    /// caso ainda não exista nenhum administrador. Laboratórios só entram por convite.
    /// </summary>
    public static async Task SeedAsync(AppDbContext context, IConfiguration configuration, ILogger logger)
    {
        await SeedAdministradorAsync(context, configuration, logger);
        await SeedExamesPadraoAsync(context, logger);
    }

    /// <summary>
    /// Garante os exames padrão (catálogo) em todos os laboratórios, inclusive nos cadastrados
    /// antes do catálogo existir. Não recria exame desativado: só os códigos que faltam.
    /// </summary>
    private static async Task SeedExamesPadraoAsync(AppDbContext context, ILogger logger)
    {
        var laboratorios = await context.Laboratorios.IgnoreQueryFilters().Select(l => l.Id).ToListAsync();
        var existentes = await context.TiposExame.IgnoreQueryFilters()
            .Where(t => t.CodigoPadrao != null)
            .Select(t => new { t.LaboratorioId, t.CodigoPadrao })
            .ToListAsync();

        var novos = laboratorios
            .SelectMany(id => CatalogoExames.CriarFaltantes(id,
                existentes.Where(e => e.LaboratorioId == id).Select(e => e.CodigoPadrao!).ToList()))
            .ToList();
        if (novos.Count == 0) return;

        context.TiposExame.AddRange(novos);
        await context.SaveChangesAsync();
        logger.LogInformation("{Quantidade} exames padrão cadastrados.", novos.Count);
    }

    private static async Task SeedAdministradorAsync(AppDbContext context, IConfiguration configuration, ILogger logger)
    {
        if (await context.Usuarios.AnyAsync(u => u.Papel == PapelUsuario.Administrador))
            return;

        var email = configuration["Admin:Email"];
        var senha = configuration["Admin:Senha"];

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(senha))
        {
            logger.LogWarning(
                "Nenhum administrador cadastrado. Configure Admin:Email e Admin:Senha para criá-lo.");
            return;
        }

        context.Usuarios.Add(new Usuario
        {
            Nome = configuration["Admin:Nome"] ?? "Administrador",
            Email = email.Trim().ToLowerInvariant(),
            SenhaHash = BCrypt.Net.BCrypt.HashPassword(senha),
            Ativo = true,
            Papel = PapelUsuario.Administrador
        });

        await context.SaveChangesAsync();
        logger.LogInformation("Administrador {Email} criado.", email);
    }
}
