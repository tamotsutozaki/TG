using LabPat.Application.Common;

namespace LabPat.Application.Features.TiposExame;

// Exame padrão envia a Estrutura (só referências, unidades e textos mudam); os demais, o Conteudo
public record CreateTemplateLaudoInput(string? Conteudo, EstruturaLaudo? Estrutura = null);
