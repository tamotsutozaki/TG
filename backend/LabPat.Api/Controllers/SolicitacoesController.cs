using LabPat.Application.Features.Solicitacoes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LabPat.Api.Controllers;

[ApiController]
[Route("api/solicitacoes")]
[Authorize(Roles = "Patologista,Veterinario")]
public class SolicitacoesController(ISolicitacaoService solicitacaoService) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll() =>
        Ok(await solicitacaoService.GetAllAsync());

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var s = await solicitacaoService.GetByIdAsync(id);
        return s is null ? NotFound() : Ok(s);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateSolicitacaoInput input)
    {
        var created = await solicitacaoService.CreateAsync(input);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}/status")]
    [Authorize(Roles = "Patologista")]
    public async Task<IActionResult> UpdateStatus(int id, [FromBody] UpdateStatusInput input)
    {
        var updated = await solicitacaoService.UpdateStatusAsync(id, input);
        return updated is null ? NotFound() : Ok(updated);
    }

    // Laboratório corrige dados que vieram errados (paciente, tutor, exame, descrição clínica)
    [HttpPut("{id:int}")]
    [Authorize(Roles = "Patologista")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateSolicitacaoInput input)
    {
        var updated = await solicitacaoService.UpdateAsync(id, input);
        return updated is null ? NotFound() : Ok(updated);
    }

    // Amostra imprópria: registra o motivo e volta a aguardar uma nova amostra
    [HttpPost("{id:int}/recusar-amostra")]
    [Authorize(Roles = "Patologista")]
    public async Task<IActionResult> RecusarAmostra(int id, [FromBody] MotivoInput input)
    {
        var updated = await solicitacaoService.RecusarAmostraAsync(id, input);
        return updated is null ? NotFound() : Ok(updated);
    }

    [HttpPost("{id:int}/cancelar")]
    [Authorize(Roles = "Patologista")]
    public async Task<IActionResult> Cancelar(int id, [FromBody] MotivoInput input)
    {
        var updated = await solicitacaoService.CancelarAsync(id, input);
        return updated is null ? NotFound() : Ok(updated);
    }

    // Desfaz o cancelamento: volta ao status em que estava antes de cancelar
    [HttpPost("{id:int}/reabrir")]
    [Authorize(Roles = "Patologista")]
    public async Task<IActionResult> Reabrir(int id, [FromBody] MotivoInput input)
    {
        var updated = await solicitacaoService.ReabrirAsync(id, input);
        return updated is null ? NotFound() : Ok(updated);
    }

    [HttpGet("consulta/{codigo}")]
    [AllowAnonymous]
    public async Task<IActionResult> ConsultaPublica(string codigo)
    {
        var result = await solicitacaoService.GetByCodigoPublicoAsync(codigo);
        return result is null ? NotFound() : Ok(result);
    }
}
