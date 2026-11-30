using LabPat.Application.Common;
using LabPat.Application.Features.Vinculos;
using LabPat.Domain.Entities;
using LabPat.Domain.Enums;
using LabPat.Domain.Interfaces;

namespace LabPat.Application.Features.TiposExame;

public class TipoExameService(
    ITipoExameRepository tipoExameRepository,
    IInsumoRepository insumoRepository,
    IAcessoVeterinarioService acessoVeterinario,
    ICurrentUser currentUser,
    IUnitOfWork unitOfWork) : ITipoExameService
{
    public async Task<IEnumerable<TipoExameDto>> GetAllAsync(int? laboratorioId = null, bool incluirInativos = false)
    {
        // Veterinário consulta os exames oferecidos por um laboratório com vínculo aprovado
        if (currentUser.Papel == PapelUsuario.Veterinario.ToString())
        {
            if (laboratorioId is not int id)
                throw new RegraNegocioException("Informe o laboratório.");
            await acessoVeterinario.EntrarNoLaboratorioAsync(id);
        }

        // Só o laboratório vê os inativos (na tela de tipos de exame, para reativar)
        var tipos = await tipoExameRepository.GetAllAsync(
            incluirInativos && currentUser.Papel == PapelUsuario.Patologista.ToString());
        return tipos.Select(t => ToDto(t));
    }

    public async Task<TipoExameDetalhadoDto?> GetByIdAsync(int id)
    {
        var tipo = await tipoExameRepository.GetByIdComDetalhesAsync(id);
        if (tipo is null) return null;

        var templates = tipo.Templates
            .OrderByDescending(t => t.Versao)
            .Select(ToDto);

        var insumos = tipo.ExameInsumos
            .Select(ei => new ExameInsumoDto(
                ei.InsumoId, ei.Insumo.Nome, ei.Insumo.UnidadeMedida, ei.QuantidadeConsumida, ei.Insumo.Ativo));

        return new TipoExameDetalhadoDto(
            tipo.Id, tipo.Nome, tipo.Descricao, tipo.PrazoEstimadoDias, tipo.Ativo,
            tipo.CodigoPadrao is not null, templates, insumos);
    }

    public async Task<TipoExameDto> CreateAsync(CreateTipoExameInput input)
    {
        Validacao.Faixa(input.PrazoEstimadoDias, 1, 365, "O prazo estimado (dias)");
        var tipo = new TipoExame
        {
            Nome = Validacao.Obrigatorio(input.Nome, "o nome do tipo de exame"),
            Descricao = input.Descricao,
            PrazoEstimadoDias = input.PrazoEstimadoDias
        };

        await tipoExameRepository.AddAsync(tipo);
        await unitOfWork.CommitAsync();

        return ToDto(tipo);
    }

    public async Task<TipoExameDto?> UpdateAsync(int id, UpdateTipoExameInput input)
    {
        var tipo = await tipoExameRepository.GetByIdAsync(id);
        if (tipo is null) return null;

        Validacao.Faixa(input.PrazoEstimadoDias, 1, 365, "O prazo estimado (dias)");
        tipo.Nome = Validacao.Obrigatorio(input.Nome, "o nome do tipo de exame");
        tipo.Descricao = input.Descricao;
        tipo.PrazoEstimadoDias = input.PrazoEstimadoDias;
        tipo.Ativo = input.Ativo;

        tipoExameRepository.Update(tipo);
        await unitOfWork.CommitAsync();

        return ToDto(tipo);
    }

    public async Task<bool> DeleteAsync(int id)
    {
        var tipo = await tipoExameRepository.GetByIdAsync(id);
        if (tipo is null) return false;

        tipo.Ativo = false;
        tipoExameRepository.Update(tipo);
        await unitOfWork.CommitAsync();

        return true;
    }

    public async Task<TemplateLaudoDto?> AddTemplateAsync(int tipoExameId, CreateTemplateLaudoInput input)
    {
        var tipo = await tipoExameRepository.GetByIdComDetalhesAsync(tipoExameId);
        if (tipo is null) return null;

        var atual = tipo.Templates.OrderByDescending(t => t.Versao).FirstOrDefault();
        var estruturaAtual = EstruturaLaudoRegras.Desserializar(atual?.Estrutura);

        var template = new TemplateLaudo
        {
            TipoExameId = tipoExameId,
            Versao = (atual?.Versao ?? 0) + 1
        };

        if (estruturaAtual is not null)
        {
            // Exame padrão: os campos não mudam, só referências, unidades e textos fixos
            if (input.Estrutura is null)
                throw new RegraNegocioException("Envie os campos do modelo estruturado.");
            template.Estrutura = EstruturaLaudoRegras.Serializar(
                EstruturaLaudoRegras.AplicarEdicaoDoModelo(estruturaAtual, input.Estrutura));
        }
        else
        {
            template.Conteudo = Validacao.Obrigatorio(input.Conteudo, "o conteúdo do modelo");
            if (template.Conteudo.Length > 10000)
                throw new RegraNegocioException("O modelo pode ter no máximo 10000 caracteres.");
        }

        tipo.Templates.Add(template);
        await unitOfWork.CommitAsync();

        return ToDto(template);
    }

    public async Task<ExameInsumoDto?> VincularInsumoAsync(int tipoExameId, VincularInsumoInput input)
    {
        var tipo = await tipoExameRepository.GetByIdComDetalhesAsync(tipoExameId);
        if (tipo is null) return null;

        // Consulta filtrada: insumo de outro laboratório não é encontrado
        var insumoDoLaboratorio = await insumoRepository.GetByIdAsync(input.InsumoId);
        if (insumoDoLaboratorio is null || !insumoDoLaboratorio.Ativo)
            throw new RegraNegocioException("Insumo inválido.");

        if (input.QuantidadeConsumida <= 0)
            throw new RegraNegocioException("A quantidade consumida deve ser maior que zero.");
        Validacao.Faixa(input.QuantidadeConsumida, 0.001m, 99999m, "A quantidade consumida");

        var vinculo = tipo.ExameInsumos.FirstOrDefault(ei => ei.InsumoId == input.InsumoId);

        if (vinculo is not null)
        {
            vinculo.QuantidadeConsumida = input.QuantidadeConsumida;
        }
        else
        {
            vinculo = new ExameInsumo
            {
                TipoExameId = tipoExameId,
                InsumoId = input.InsumoId,
                QuantidadeConsumida = input.QuantidadeConsumida
            };
            tipo.ExameInsumos.Add(vinculo);
        }

        await unitOfWork.CommitAsync();

        var insumo = vinculo.Insumo;
        return new ExameInsumoDto(
            vinculo.InsumoId,
            insumo?.Nome ?? string.Empty,
            insumo?.UnidadeMedida ?? string.Empty,
            vinculo.QuantidadeConsumida);
    }

    public async Task<bool> DesvincularInsumoAsync(int tipoExameId, int insumoId)
    {
        var tipo = await tipoExameRepository.GetByIdComDetalhesAsync(tipoExameId);
        if (tipo is null) return false;

        var vinculo = tipo.ExameInsumos.FirstOrDefault(ei => ei.InsumoId == insumoId);
        if (vinculo is null) return false;

        tipo.ExameInsumos.Remove(vinculo);
        await unitOfWork.CommitAsync();

        return true;
    }

    private static TipoExameDto ToDto(TipoExame t) =>
        new(t.Id, t.Nome, t.Descricao, t.PrazoEstimadoDias, t.Ativo, t.CodigoPadrao is not null);

    private static TemplateLaudoDto ToDto(TemplateLaudo t) =>
        new(t.Id, t.Conteudo, t.Versao, t.CriadoEm, EstruturaLaudoRegras.Desserializar(t.Estrutura));
}
