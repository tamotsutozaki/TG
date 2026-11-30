# APÊNDICE A – Questionário de avaliação

O questionário a seguir foi respondido pela patologista colaboradora após o uso do sistema, em um formulário editável. A primeira parte apresenta o objetivo da pesquisa e pede o consentimento da participante: a participação é voluntária, as respostas são citadas sem identificá-la e utilizadas exclusivamente para fins acadêmicos, e nenhum dado de pacientes, tutores ou veterinários é publicado.

**Seção 1 – Perfil e rotina do laboratório**

- Qual é a sua função? (patologista veterinário; médico veterinário clínico ou solicitante; outra)
- Há quanto tempo atua na área? (menos de 2 anos; de 2 a 5 anos; de 6 a 10 anos; mais de 10 anos)
- Antes do LabPat, como as solicitações chegavam? (aplicativo de mensagens; e-mail; guia em papel; sistema próprio; outra forma)
- Onde as solicitações e o andamento eram registrados? (caderno ou papel; planilha; outro sistema; não havia registro centralizado; outro)
- Quantos exames o laboratório recebe por semana, em média? (até 10; de 11 a 30; de 31 a 100; mais de 100)
- Quais exames são os mais frequentes?
- Como o estoque de insumos era controlado antes do LabPat?

**Seção 2 – Tempo e esforço: antes e com o LabPat**

Tempo médio, em minutos, no processo anterior e com o LabPat, para: registrar uma solicitação por digitação manual; registrar uma solicitação a partir da foto ou do PDF da guia; redigir o laudo de um hemograma; redigir o laudo de um bioquímico ou de uma urinálise; localizar uma solicitação e informar o andamento; e conferir o estoque de insumos. Em seguida:

- Por semana, quantas vezes veterinários ou tutores entravam em contato para perguntar sobre o andamento de um exame? Isso mudou durante o uso do LabPat?
- Comparando com o processo anterior, quanto tempo você estima que economiza por exame ou por semana?
- A extração por IA acertou os dados? Quantos campos precisou corrigir, em média?

**Seção 3 – Afirmações (1 = discordo totalmente; 2 = discordo; 3 = indiferente; 4 = concordo; 5 = concordo totalmente)**

Utilidade percebida:

- U1. O sistema reduz o tempo gasto para abrir e organizar solicitações de exame.
- U2. As informações das solicitações ficam mais completas e padronizadas do que no processo anterior.
- U3. O controle de estoque integrado aos exames é útil na rotina do laboratório.
- U4. O laudo em PDF, com os dados do laboratório e do responsável técnico, atende às necessidades da rotina.
- U5. Os exames já cadastrados, com campos e valores de referência, agilizam a emissão do laudo.

Facilidade de uso percebida:

- F1. Foi fácil aprender a usar o sistema.
- F2. As telas são claras e as ações estão onde eu esperava encontrá-las.
- F3. O painel mostra com clareza o que precisa ser feito no dia.

Entrada por inteligência artificial:

- I1. O preenchimento automático a partir da foto ou do PDF da guia reduz a digitação.
- I2. Os dados preenchidos pela IA estavam corretos ou exigiram poucas correções.
- I3. Eu usaria a opção de enviar a solicitação por áudio.

Transparência e privacidade:

- T1. A consulta do andamento pelo código torna o acompanhamento do exame mais transparente.
- T2. A consulta pública mostra apenas as informações necessárias, sem expor dados pessoais.

Intenção de uso:

- N1. Eu usaria o sistema no meu dia a dia.
- N2. Eu recomendaria o sistema a outros profissionais.

**Seção 4 – Perguntas abertas**

- Das melhorias implementadas a partir dos seus apontamentos, quais fizeram mais diferença? Por quê?
- O que mais ajudou no uso do sistema?
- O que dificultou ou ainda poderia ser melhorado?
- Há alguma funcionalidade que você sentiu falta?

# APÊNDICE B – Roteiro de testes funcionais

Foi elaborado um roteiro de 52 passos, organizados em 11 partes, para a verificação do sistema no navegador, com uma janela para cada perfil (administrador, laboratório e veterinário) e uma janela sem login para a consulta pública. O roteiro foi escrito para ser executado manualmente e, depois, automatizado integralmente, como descrito na seção 3.2.1. O @qua:roteiro resume as partes do roteiro e o que cada uma verifica.

{{quadro id="roteiro" titulo="Partes do roteiro de testes funcionais" fonte="Elaborado pelo autor (2026)." larguras="5,11"}}
| Parte | O que verifica |
| 1. Administrador e convites | Geração, cópia, revogação e expiração de convites |
| 2. Cadastro do laboratório | Cadastro pelo link, busca da UF, validação do CNPJ e uso único do convite |
| 3. Configuração do laboratório | Exames padrão, ajuste do modelo estruturado, tipos de exame próprios, modelos de laudo, insumos e estoque |
| 4. Conta e vínculo do veterinário | Criação da conta, busca de laboratórios, pedido e aprovação do vínculo |
| 5. Solicitações, laudo e consulta | Solicitação manual e por IA, correção dos dados, status, laudo estruturado, PDF, desconto de estoque, painel, recusa de amostra, cancelamento, reabertura e consulta pública |
| 6. Dois laboratórios | Isolamento dos dados entre laboratórios |
| 7. Desfazer vínculo | Perda de acesso e leitura do que o veterinário enviou |
| 8. Perfil e senha | Edição dos dados, troca do responsável técnico e troca de senha |
| 9. Desativação de contas | Efeito imediato da desativação e reativação de contas |
| 10. Permissões | Bloqueio das telas e das rotas conforme o perfil |
| 11. Celular | Uso das telas em um celular |
{{/quadro}}

Na execução automatizada do roteiro na versão final do sistema, os 52 passos, executados como 53 casos de teste, foram aprovados, como mostra a @tab:testes-interface.

# APÊNDICE C – Material utilizado na avaliação da extração

A @fig:guia-teste reproduz a guia de solicitação fictícia utilizada na avaliação da extração multimodal (seção 3.2.2), enviada nos formatos PNG e PDF. Todos os nomes, registros e contatos são fictícios.

{{figura id="guia-teste" arquivo="guia-teste.png" largura="10" titulo="Guia de solicitação fictícia utilizada nos testes de extração" fonte="Elaborado pelo autor (2026)."}}

O mesmo pedido foi gravado em áudio, no formato WAV, com voz sintética, contendo a seguinte fala:

> Olá, aqui é o doutor Rafael Moura, CRMV São Paulo, número dois três quatro cinco seis. Gostaria de solicitar um hemograma completo para o Thor, um cão da raça labrador, macho, de sete anos, pesando trinta e dois quilos e meio. A tutora é a Mariana Lopes, telefone dezenove, nove nove um dois três, quatro cinco seis sete. Ele está apático há três dias, com as mucosas hipocoradas e sem apetite. Obrigado.

O @qua:valores-esperados apresenta os valores esperados para os 16 campos solicitados ao modelo. Nos campos marcados como vazios, a informação não consta no material, e o acerto consistia em o modelo não preenchê-los.

{{quadro id="valores-esperados" titulo="Valores esperados na extração de dados" fonte="Elaborado pelo autor (2026)." larguras="4.4,6.2,5.4"}}
| Campo | Foto e PDF | Áudio |
| Nome do veterinário | Dr. Rafael Moura | Rafael Moura |
| Número do CRMV | 23456 | 23456 |
| UF do CRMV | SP | SP |
| E-mail do veterinário | rafael.moura@bemestar.vet | vazio |
| Telefone do veterinário | (19) 98877-6655 | vazio |
| Nome do tutor | Mariana Lopes | Mariana Lopes |
| Telefone do tutor | (19) 99123-4567 | (19) 99123-4567 |
| E-mail do tutor | vazio | vazio |
| Nome do paciente | Thor | Thor |
| Espécie | Cão | Cão |
| Raça | Labrador | Labrador |
| Sexo | Macho | Macho |
| Idade | 7 anos | 7 anos |
| Peso | 32,5 kg | 32,5 kg |
| Tipo de exame | Hemograma completo | Hemograma completo |
| Descrição clínica | Apatia há 3 dias, mucosas hipocoradas e inapetência | Apatia há três dias, mucosas hipocoradas e falta de apetite |
{{/quadro}}
