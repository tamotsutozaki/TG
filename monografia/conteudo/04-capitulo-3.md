# CAPÍTULO III

## 3 APRESENTAÇÃO, DOCUMENTAÇÃO E ANÁLISE DE DADOS

### 3.1 Desenvolvimento do sistema

Esta seção apresenta o sistema desenvolvido, denominado LabPat, organizado pelos perfis de acesso e pelos módulos que compõem o fluxo do laboratório. As telas foram capturadas com dados fictícios, cadastrados apenas para a demonstração.

#### 3.1.1 Perfis de acesso

O sistema atende os quatro perfis apresentados no diagrama de casos de uso, resumidos no @qua:perfis. Cada perfil autenticado vê um menu próprio, e as rotas da interface são protegidas por guardas que conferem o perfil do usuário. Essa proteção, no entanto, serve apenas à navegação: a API confere o perfil novamente em cada requisição, de modo que uma chamada feita diretamente a ela, sem passar pela interface, também é barrada.

{{quadro id="perfis" titulo="Perfis de acesso do sistema" fonte="Elaborado pelo autor (2026)." larguras="3.2,4,8.8"}}
| Perfil | Como obtém acesso | O que pode fazer |
| Administrador | Conta criada a partir da configuração do sistema | Gerar e revogar convites; consultar, ativar e desativar laboratórios e veterinários. Não opera os laboratórios. |
| Laboratório (patologista) | Cadastro pelo link de um convite válido | Configurar tipos de exame, modelos de laudo e estoque; aprovar vínculos; registrar e acompanhar solicitações; emitir laudos; consultar indicadores. |
| Médico(a) veterinário(a) | Cadastro livre, com nome, e-mail e CRMV | Pedir vínculo a laboratórios; enviar solicitações aos laboratórios que aprovaram o vínculo; acompanhar as próprias solicitações e baixar os laudos. |
| Tutor | Sem conta | Consultar o andamento do exame pelo código público. |
{{/quadro}}

Na configuração adotada, cada laboratório possui uma única conta de acesso, utilizada pelo patologista responsável. Essa decisão, tomada com base no perfil dos laboratórios de pequeno e médio porte que motivaram o trabalho, simplificou o controle de acesso; a criação de várias contas por laboratório, com papéis internos, é apontada como trabalho futuro.

#### 3.1.2 Organização do *backend*

Seguindo a divisão em projetos apresentada na @fig:camadas, os controladores da API foram mantidos enxutos: recebem a requisição, chamam o serviço correspondente e devolvem a resposta. As regras de negócio ficam nos serviços da camada de aplicação, organizados por funcionalidade (solicitações, laudos, tipos de exame, insumos, vínculos, administração e perfil), e o acesso aos dados é feito por repositórios, com a gravação concentrada em uma unidade de trabalho, que confirma todas as alterações de uma operação de uma só vez.

As violações de regras de negócio são sinalizadas por exceções específicas, convertidas em respostas HTTP padronizadas por um tratador global: regra de negócio violada gera o código 400, acesso negado gera o 403 e conflito, como um e-mail ou CNPJ já cadastrado, gera o 409. Conflitos de gravação simultânea detectados pelo banco também são devolvidos como 409, com uma mensagem compreensível ao usuário. O @qua:endpoints resume os recursos expostos pela API.

{{quadro id="endpoints" titulo="Recursos da API REST" fonte="Elaborado pelo autor (2026)." larguras="3.6,7.6,4.8"}}
| Recurso | Principais operações | Perfis com acesso |
| /api/auth | *Login*, cadastro de veterinário, validação de convite e cadastro de laboratório | Público |
| /api/admin | Convites (gerar, listar e revogar); laboratórios e veterinários (listar, ativar e desativar) | Administrador |
| /api/tipos-exame | Cadastro de tipos de exame, modelos de laudo (em texto livre ou estruturados) e insumos consumidos | Laboratório; leitura também para veterinário vinculado |
| /api/insumos | Cadastro de insumos e ajuste de quantidade | Laboratório |
| /api/solicitacoes | Listar, detalhar, criar, corrigir os dados, atualizar o status, recusar a amostra, cancelar e reabrir; consulta pública por código | Laboratório e veterinário; consulta: público |
| /api/laudos | Emitir, consultar e baixar o PDF | Emissão: laboratório; consulta: laboratório e veterinário |
| /api/gemini/extrair | Extração de dados de foto, PDF ou áudio | Laboratório e veterinário |
| /api/veterinarios | Pedidos de vínculo: listar, aprovar, recusar e desfazer | Laboratório |
| /api/laboratorios e /api/vinculos | Buscar laboratórios, abrir o link de vínculo, pedir e listar vínculos | Veterinário; link: público |
| /api/perfil | Dados do laboratório, dados do veterinário e troca de senha | Conforme o perfil |
{{/quadro}}

#### 3.1.3 Persistência e isolamento entre laboratórios

O banco de dados foi criado e evoluído por meio das migrações do Entity Framework Core, cinco ao final do desenvolvimento, aplicadas automaticamente na inicialização da API em ambiente de desenvolvimento e, no ambiente publicado, a partir da máquina de desenvolvimento, antes de cada nova versão da API. Para isolar os laboratórios, adotou-se a abordagem de banco compartilhado com coluna de identificação (Microsoft, 2022): as entidades que pertencem a um laboratório, como tipos de exame, insumos, tutores, pacientes e solicitações, possuem a coluna LaboratorioId e recebem um filtro global de consulta, que restringe automaticamente toda leitura ao laboratório do usuário autenticado. Quando não há laboratório definido para a requisição, o filtro não devolve nenhum registro, ou seja, o comportamento padrão é negar o acesso. Na gravação, o identificador do laboratório é preenchido automaticamente nos novos registros, sem depender de cada serviço.

O veterinário é o único caso em que o laboratório não vem do *login*, já que um mesmo veterinário pode atender vários laboratórios. Quando ele age em nome de um laboratório, por exemplo ao listar seus tipos de exame ou ao criar uma solicitação, o sistema verifica antes se há vínculo aprovado e, só então, define o laboratório da requisição. As consultas que reúnem as solicitações do veterinário em mais de um laboratório desligam o filtro global, mas aplicam uma condição explícita: ele vê as solicitações que ele próprio registrou e aquelas que os laboratórios com vínculo aprovado cadastraram com o seu CRMV.

Índices únicos no banco reforçam as regras de negócio: o CNPJ e o código do link de vínculo de cada laboratório, o *hash* do convite, o código público da solicitação, o e-mail de cada conta, o CRMV entre as contas ativas, o par veterinário e laboratório nos vínculos e o laudo de cada solicitação. O convite possui, ainda, um controle de concorrência que impede que duas requisições simultâneas o utilizem. As datas são gravadas em UTC e convertidas para o horário local na interface.

#### 3.1.4 Autenticação e segurança

O *login* devolve um JWT válido por 8 horas, com o identificador, o nome, o perfil e, no caso das contas de laboratório, o laboratório do usuário. A cada requisição autenticada, a API confere se a conta e o laboratório continuam ativos; assim, quando o administrador desativa uma conta, o acesso é interrompido imediatamente, mesmo que o *token* ainda esteja dentro da validade, e novas tentativas de *login* são recusadas. No *frontend*, um interceptador anexa o *token* às requisições e, ao receber uma resposta de sessão inválida, encerra a sessão e avisa o usuário.

As senhas são armazenadas com *hash* bcrypt e devem ter ao menos oito caracteres. O convite de laboratório é um valor aleatório de 256 bits, enviado no link e guardado no banco apenas na forma de *hash* SHA-256, de modo que nem quem tem acesso ao banco consegue reconstruir o link. Cada convite pode ser usado uma única vez, vale pelo prazo escolhido pelo administrador, de até 30 dias, e pode ser revogado enquanto não for utilizado. O código público das solicitações tem oito caracteres, sorteados por um gerador criptograficamente seguro a partir de um alfabeto sem caracteres ambíguos, como as letras I e O e os algarismos 0 e 1.

No cadastro do laboratório, o CNPJ é validado pelos dígitos verificadores, tanto no formato numérico quanto no alfanumérico, adotado pela Receita Federal a partir de julho de 2026 (Brasil, 2024). O CRMV dos veterinários e dos responsáveis técnicos é validado quanto ao número e à Unidade Federativa (UF), e não podem existir duas contas ativas com o mesmo CRMV. As chaves de assinatura dos *tokens* e de acesso ao Gemini, bem como as credenciais do administrador, ficam na configuração do ambiente e não são versionadas com o código-fonte.

#### 3.1.5 Administração e adesão de laboratórios

O administrador gera os convites na tela mostrada na @fig:admin-convites, informando opcionalmente para quem é o convite e escolhendo a validade. O link é exibido uma única vez, com um botão para copiá-lo, já que o sistema guarda apenas o seu *hash*. A lista de convites indica o estado de cada um (ativo, usado, revogado ou expirado) e, quando usado, qual laboratório se cadastrou com ele. Em telas próprias, o administrador consulta os laboratórios e os veterinários cadastrados e pode desativá-los ou reativá-los, sempre com uma confirmação.

{{figura id="admin-convites" arquivo="tela-admin-convites.png" largura="15.5" titulo="Gestão de convites pelo administrador" fonte="Elaborado pelo autor (2026)."}}

Ao abrir o link, o laboratório encontra o formulário da @fig:cadastro-laboratorio, com os dados que aparecerão no cabeçalho dos laudos: nome, CNPJ, telefone, endereço, cidade, UF e o responsável técnico, com nome e CRMV, além do e-mail e da senha de acesso. Após o cadastro, o convite passa a constar como usado e não pode ser reaproveitado.

{{figura id="cadastro-laboratorio" arquivo="tela-cadastro-laboratorio.png" largura="15.5" titulo="Cadastro do laboratório a partir do convite" fonte="Elaborado pelo autor (2026)."}}

#### 3.1.6 Configuração do laboratório

Todo laboratório começa com cinco exames padrão já cadastrados: hemograma, bioquímico, urinálise, coproparasitológico e citologia aspirativa. Esse recurso foi implementado a partir de um pedido da patologista colaboradora durante a validação (seção 3.2.4), que observou que montar do zero os campos e os valores de referência de cada exame tomava tempo e que os exames mais frequentes do laboratório seguem sempre a mesma estrutura. Cada exame padrão tem prazo estimado em dias, usado para calcular a previsão de conclusão das solicitações, e um modelo de laudo estruturado, organizado em seções. Nas seções em forma de tabela, cada campo tem rótulo, valor de referência e unidade, como no eritrograma, no leucograma, com os valores relativo e absoluto da contagem diferencial, e no exame físico, químico e do sedimento da urinálise; nas seções de texto, como a descrição e a interpretação da citologia, há apenas o título e um texto livre. O modelo traz ainda informações fixas, como o material e a metodologia, e notas que saem ao final do laudo. Conforme confirmado pela patologista, os valores de referência adotados são os mesmos para todas as espécies.

Os campos e as seções dos exames padrão são fixos, mas o laboratório pode ajustar as referências, as unidades e os textos fixos na tela da @fig:templates. Cada ajuste gera uma nova versão do modelo, e cada laudo guarda uma cópia da estrutura usada na emissão, de modo que alterações futuras não afetam os laudos já emitidos. O laboratório também pode cadastrar outros tipos de exame, com nome, descrição e prazo; nesses, o modelo de laudo é um texto livre, igualmente versionado. Tipos de exame e insumos são desativados logicamente, preservando o histórico das solicitações já registradas.

{{figura id="templates" arquivo="tela-templates.png" largura="15.5" titulo="Modelo de laudo estruturado do hemograma, com valores de referência e unidades editáveis" fonte="Elaborado pelo autor (2026)."}}

O controle de estoque é feito na tela de insumos, em que se cadastram o nome, a unidade de medida e a quantidade mínima de cada item e se ajusta a quantidade atual, por exemplo após uma compra ou um inventário. Os insumos com quantidade abaixo do mínimo recebem destaque visual, como mostra a @fig:estoque.

{{figura id="estoque" arquivo="tela-estoque.png" largura="15.5" titulo="Controle de estoque com destaque para os itens abaixo do mínimo" fonte="Elaborado pelo autor (2026)."}}

O vínculo entre o estoque e os exames é configurado no diálogo de insumos consumidos de cada tipo de exame (@fig:insumos-consumidos), em que o laboratório informa quais insumos e em que quantidade cada exame consome. Se um insumo já vinculado for informado novamente, apenas a quantidade é atualizada. Essa configuração é a base do desconto automático de estoque, feito na emissão do laudo.

{{figura id="insumos-consumidos" arquivo="tela-insumos-consumidos.png" largura="15.5" titulo="Insumos consumidos por tipo de exame" fonte="Elaborado pelo autor (2026)."}}

#### 3.1.7 Veterinários e vínculos

Na tela de veterinários (@fig:veterinarios), o laboratório encontra o link de vínculo, que pode ser enviado aos veterinários com quem trabalha, os pedidos pendentes, que pode aprovar ou recusar, e a lista de veterinários vinculados, com a opção de desfazer o vínculo.

{{figura id="veterinarios" arquivo="tela-veterinarios.png" largura="15.5" titulo="Gestão de vínculos com veterinários pelo laboratório" fonte="Elaborado pelo autor (2026)."}}

O veterinário, por sua vez, cria a conta informando nome, e-mail, senha e CRMV, sem necessidade de aprovação prévia, e pode pedir vínculo de duas formas: pelo link recebido do laboratório, que funciona mesmo antes do *login* e o leva de volta ao pedido após entrar, ou pela busca de laboratórios por nome ou cidade, na tela da @fig:meus-laboratorios, que também mostra a situação de cada vínculo (pendente, aprovado, recusado ou desfeito).

{{figura id="meus-laboratorios" arquivo="tela-meus-laboratorios.png" largura="15.5" titulo="Laboratórios do veterinário e busca de laboratórios" fonte="Elaborado pelo autor (2026)."}}

Sem vínculo aprovado, o veterinário não consegue criar solicitações para o laboratório. Após uma recusa, ele pode pedir o vínculo novamente. Se o laboratório desfizer um vínculo aprovado, o veterinário deixa de enviar novas solicitações e de ver as que o laboratório cadastrou em seu nome, mas mantém o acesso, apenas para leitura, às solicitações que ele mesmo enviou e aos respectivos laudos.

#### 3.1.8 Solicitações e entrada multimodal com IA

O formulário de nova solicitação é organizado em seções: o laboratório de destino, no caso do veterinário, escolhido entre os que aprovaram o vínculo; o método de entrada; o exame, com o tipo e a descrição clínica; os dados do veterinário solicitante, preenchidos apenas quando a solicitação é registrada pelo laboratório, já que a do veterinário usa os dados da própria conta; os dados do tutor; e os dados do paciente. Ao salvar, o sistema reaproveita, dentro do laboratório, os cadastros já existentes: o tutor é localizado pelo telefone, o paciente pelo nome entre os animais do tutor e o veterinário solicitante pelo CRMV. Em seguida, gera o código público e calcula a data estimada de conclusão a partir do prazo do tipo de exame. Os campos são validados durante a digitação, com máscaras para telefone e CRMV, e o botão de criar a solicitação só é habilitado quando todos os campos obrigatórios estão preenchidos; se o laboratório não tiver nenhum tipo de exame ativo, o formulário explica o motivo em vez de apenas marcar o campo como inválido. Os campos de UF aceitam a sigla ou o nome do estado, filtrando a lista enquanto o usuário digita.

Os métodos de entrada são quatro: manual, foto da guia, PDF e áudio. Nos três últimos, o usuário envia o arquivo e aciona a extração com IA, que segue a sequência da @fig:sequencia. A API aceita arquivos de imagem, PDF e áudio de até 10 MB e envia ao Gemini o arquivo e uma instrução que descreve os 16 campos esperados: nome, CRMV, UF, e-mail e telefone do veterinário; nome, telefone e e-mail do tutor; nome, espécie, raça, sexo, idade e peso do paciente; tipo de exame; e descrição clínica. A instrução pede que os campos não encontrados no documento sejam devolvidos como nulos, e a geração usa temperatura 0,1, que torna as respostas mais literais, e resposta no formato JSON.

Durante os testes, verificou-se que o modelo às vezes devolve números em campos pedidos como texto, como o peso. Por isso, a leitura da resposta foi implementada de forma tolerante, aceitando números e valores lógicos onde se esperava texto e ignorando estruturas inesperadas; se, ainda assim, a resposta não puder ser interpretada, a API devolve uma mensagem de erro amigável e o usuário pode preencher o formulário manualmente. No *frontend*, os dados recebidos passam por ajustes antes de preencher o formulário: o peso é convertido para o formato com vírgula, a idade em texto, como "7 anos", é separada em anos e meses e o tipo de exame é associado aos tipos cadastrados pelo laboratório, ignorando acentos e permitindo que "Hemograma completo" corresponda a "Hemograma". A @fig:nova-solicitacao-ia mostra o formulário preenchido a partir da foto de uma guia fictícia.

{{figura id="nova-solicitacao-ia" arquivo="tela-nova-solicitacao-ia.png" largura="14.5" titulo="Formulário de solicitação preenchido pela IA a partir da foto da guia" fonte="Elaborado pelo autor (2026)."}}

O método de entrada fica registrado na solicitação. A lista de solicitações do veterinário, mostrada na @fig:solicitacoes-veterinario, reúne os pedidos enviados a todos os laboratórios a que ele está vinculado, com uma coluna que identifica cada laboratório.

{{figura id="solicitacoes-veterinario" arquivo="tela-solicitacoes-veterinario.png" largura="15.5" titulo="Solicitações de um veterinário vinculado a dois laboratórios" fonte="Elaborado pelo autor (2026)."}}

#### 3.1.9 Acompanhamento e emissão do laudo

A página de detalhe da solicitação apresenta o progresso do exame, os dados do paciente e do tutor, os dados do exame e do solicitante e o histórico das mudanças de status. O laboratório avança o status escolhendo a próxima etapa, com uma observação opcional; a etapa Concluído não aparece entre as opções, pois só é atingida com a emissão do laudo. A partir dos estados Amostra recebida ou Em análise, o botão de emitir laudo abre o modelo em uso do tipo de exame. Nos exames padrão, o patologista encontra os campos, as referências e as unidades já na tela e digita apenas os resultados, como mostra a @fig:editor-laudo; nos demais exames, o editor de texto é aberto com o modelo em texto livre, que o patologista completa com os achados do caso.

{{figura id="editor-laudo" arquivo="tela-editor-laudo.png" largura="14.5" titulo="Emissão do laudo de um exame padrão: os resultados são digitados nos campos do modelo" fonte="Elaborado pelo autor (2026)."}}

Ao confirmar a emissão, o sistema executa, em uma única transação, as seguintes operações: verifica se a amostra já foi recebida e se a solicitação ainda não possui laudo; registra o laudo com os resultados, a data de emissão e o responsável técnico vigente no laboratório, guardando, nos exames padrão, uma cópia da estrutura preenchida, com as referências da versão do modelo em uso; conclui a solicitação, gerando o registro de histórico; e desconta do estoque os insumos configurados para o tipo de exame. Os rótulos, as referências e as unidades vêm sempre do modelo armazenado no servidor, e não da requisição, o que impede que sejam alterados na emissão. O responsável técnico é copiado para o laudo no momento da emissão: se o laboratório o trocar depois, em sua tela de perfil, os novos laudos sairão com o novo responsável, e os já emitidos manterão a assinatura original. A @fig:detalhe-concluido mostra uma solicitação concluída, com o laudo e o histórico completo.

{{figura id="detalhe-concluido" arquivo="tela-detalhe-concluido.png" largura="14" titulo="Solicitação concluída com o laudo estruturado e o histórico de status" fonte="Elaborado pelo autor (2026)."}}

O laudo em PDF, gerado com a biblioteca QuestPDF no momento do *download*, traz no cabeçalho o nome, o CNPJ, o endereço e os contatos do laboratório; em seguida, a identificação da solicitação, os dados do paciente e do tutor e o veterinário solicitante com seu CRMV; depois, o resultado do exame, que, nos exames padrão, é impresso em uma tabela por seção, com as colunas de resultado, referência e unidade; no rodapé, a assinatura do responsável técnico, com o CRMV, e a data e a hora de emissão no horário de Brasília (@fig:laudo-pdf). O veterinário solicitante acessa o mesmo laudo e o mesmo PDF pela sua conta.

{{figura id="laudo-pdf" arquivo="laudo-pdf.png" largura="12" titulo="Laudo em PDF de um hemograma gerado pelo sistema" fonte="Elaborado pelo autor (2026)."}}

Antes da emissão do laudo, o laboratório pode corrigir os dados da solicitação que tenham chegado errados, como o tipo de exame, a descrição clínica e os dados do paciente e do tutor, e pode também recusar a amostra ou cancelar a solicitação. Esses recursos surgiram a partir da validação com a patologista colaboradora (seção 3.2.4). A recusa, possível com a amostra já recebida, registra o motivo no histórico e devolve a solicitação ao estado Aguardando amostra, à espera de uma nova coleta; enquanto isso, a página mostra um aviso com o motivo, visível também para o veterinário (@fig:recusa-amostra). O cancelamento encerra a solicitação sem laudo, no estado Cancelado, também com motivo obrigatório, e pode ser desfeito pelo laboratório: a reabertura devolve a solicitação ao estado em que estava, com o mesmo código, e também registra o motivo. Depois da emissão do laudo, nenhuma dessas operações é permitida, para que o laudo assinado não passe a mostrar dados diferentes dos que o patologista viu.

{{figura id="recusa-amostra" arquivo="tela-recusa-amostra.png" largura="14.5" titulo="Solicitação aguardando nova amostra após a recusa da anterior" fonte="Elaborado pelo autor (2026)."}}

#### 3.1.10 Painel de indicadores

Ao entrar no sistema, o laboratório vê o painel da @fig:dashboard. A primeira versão do painel mostrava apenas totais e a distribuição das solicitações por status; durante a validação, a patologista pediu que o painel levasse às telas correspondentes, e o painel foi reorganizado para mostrar o que precisa ser feito. O bloco principal, de solicitações ativas, agrupa as solicitações em andamento pela próxima ação (prontas para laudo, novas solicitações e aguardando amostra), da mais urgente para a menos urgente, com o paciente, a espécie, o exame, o veterinário e o prazo, destacado em cores conforme esteja atrasado, vença no dia ou nos próximos dias. Acima dele, aparecem alertas apenas quando há algo a resolver: prazos vencidos, solicitações que vencem no dia, insumos abaixo do mínimo e pedidos de vínculo de veterinários. Ao lado, ficam os laudos concluídos recentemente, com o *download* do PDF, e os indicadores dos últimos 30 dias: solicitações recebidas, concluídas, tempo médio até a emissão do laudo e percentual de laudos emitidos no prazo. Cada item leva à tela correspondente, e os alertas levam à lista de solicitações já filtrada.

{{figura id="dashboard" arquivo="tela-dashboard.png" largura="15.5" titulo="Painel do laboratório com as solicitações ativas, os alertas e os indicadores" fonte="Elaborado pelo autor (2026)."}}

#### 3.1.11 Página inicial e consulta pública

A página inicial do sistema é pública e tem como principal função a consulta do exame pelo código (@fig:home). Ela também orienta os veterinários a entrar ou criar uma conta e informa que os laboratórios entram no sistema por convite.

{{figura id="home" arquivo="tela-home.png" largura="9" titulo="Página inicial pública" fonte="Elaborado pelo autor (2026)."}}

Ao informar o código, o tutor ou o solicitante vê o andamento do exame, com uma barra que indica a etapa atual, o código, o status, o laboratório, o tipo de exame, o nome do animal, a data da solicitação e a previsão de conclusão (@fig:consulta-publica). Em atenção ao princípio da necessidade da LGPD, a consulta não exibe dados pessoais do tutor nem do veterinário, nem a descrição clínica ou o resultado do exame. Quando a solicitação é cancelada, a consulta informa apenas o cancelamento, sem o motivo.

{{figura id="consulta-publica" arquivo="tela-consulta-publica.png" largura="9" titulo="Consulta pública do exame pelo código" fonte="Elaborado pelo autor (2026)."}}

#### 3.1.12 Responsividade e implantação

A interface foi adaptada a telas estreitas: no celular, o menu lateral passa a abrir como gaveta, e as tabelas e os diálogos se ajustam à largura da tela, como mostra a @fig:celular.

{{figura id="celular" arquivo="tela-celular.png" largura="14" titulo="Telas do sistema em um celular: consulta pública, solicitações e menu" fonte="Elaborado pelo autor (2026)."}}

Durante o desenvolvimento, o sistema foi executado localmente, com o banco de dados no SQL Server LocalDB. Para a validação com a patologista colaboradora, o sistema foi publicado no Microsoft Azure, por meio do programa Azure for Students: o *frontend* no Azure Static Web Apps, a API no Azure App Service, em plano Linux, e o banco de dados no Azure SQL Database, na oferta gratuita, que pausa o banco quando não há uso. Como as chaves, a conexão com o banco, o endereço autorizado do *frontend* e as credenciais do administrador são lidos da configuração, a publicação não exigiu alterações no código. As novas versões foram publicadas a partir da máquina de desenvolvimento, depois de aprovadas no roteiro de testes automatizados, e o sistema permanece disponível pelo navegador, sem depender de uma instalação local.

### 3.2 Implementação, avaliação e análise dos testes realizados

#### 3.2.1 Testes funcionais automatizados

Os testes funcionais foram automatizados com a biblioteca Playwright, escrita em Python, que controla o navegador Chromium e interage com as telas reais do sistema, como faria um usuário: preenche formulários, escolhe opções, clica em botões, baixa arquivos e confere o que aparece na tela. A suíte automatiza integralmente o roteiro de 52 passos, organizados em 11 partes, apresentado no Apêndice B, e cada passo corresponde a um caso de teste com as mesmas ações e as mesmas conferências do roteiro manual.

Para não interferir no ambiente de desenvolvimento, a própria suíte prepara um ambiente isolado a cada execução: apaga e recria um banco de dados exclusivo para testes, inicia uma instância da API ligada a esse banco e uma instância do *frontend* configurada para acessá-la. Assim como no roteiro manual, cada perfil usa uma sessão separada do navegador, com o seu próprio login: administrador, laboratório, veterinário e um visitante sem login, para a consulta pública. Os passos são executados em sequência e os dados criados em um passo, como os convites, os laboratórios e as solicitações, são usados nos seguintes, o que exercita o fluxo completo, da geração do convite pelo administrador à emissão do laudo e à desativação de contas.

Algumas conferências vão além do que aparece na tela. Os laudos baixados em PDF têm o texto extraído e verificado, para confirmar o cabeçalho do laboratório, os dados do paciente, o veterinário solicitante, o responsável técnico com CRMV e o horário de Brasília; a troca do responsável técnico é verificada comparando o PDF de um laudo novo com o de um laudo emitido antes da troca. A consulta pública é verificada também quanto ao que não deve aparecer, como o nome e o telefone do tutor. A última parte repete a navegação com a tela de um celular, de 390 *pixels* de largura, e confere que o menu abre como gaveta e que nenhuma página rola na horizontal. Nos passos de extração por IA, a resposta do Gemini foi simulada com os dados da guia fictícia, para que o resultado não dependesse da rede nem da disponibilidade do serviço; a qualidade da extração real foi medida separadamente, como descrito na seção 3.2.2.

As funcionalidades acrescentadas a partir da validação foram incorporadas aos passos existentes do roteiro: a configuração do laboratório passou a conferir os exames padrão e o ajuste do modelo estruturado; a emissão do laudo passou a preencher os campos do hemograma e a conferir as tabelas do PDF; e os passos de solicitação passaram a verificar a correção dos dados, a recusa da amostra, o cancelamento, a reabertura, a busca da UF e o painel. A suíte também verifica os casos de erro previstos: o convite revogado ou já utilizado, o CNPJ com dígito verificador inválido, a senha curta e a confirmação diferente, o CRMV já cadastrado, a senha atual incorreta, a conta desativada, que perde o acesso imediatamente, e o acesso a telas de outro perfil, que redireciona o usuário para a sua página inicial. A @tab:testes-interface apresenta o resultado da execução na versão final do sistema, em 30 de novembro de 2026. O passo 5.3, que repete a extração com o PDF e com o áudio, foi executado como dois casos de teste.

{{tabela id="testes-interface" titulo="Resultados dos testes funcionais automatizados" fonte="Elaborado pelo autor (2026)." larguras="10,3,3"}}
| Parte do roteiro | Casos de teste | Aprovados |
| 1. Administrador e convites | 5 | 5 |
| 2. Cadastro do laboratório | 5 | 5 |
| 3. Configuração do laboratório | 6 | 6 |
| 4. Conta e vínculo do veterinário | 7 | 7 |
| 5. Solicitações, laudo e consulta | 13 | 13 |
| 6. Dois laboratórios | 4 | 4 |
| 7. Desfazer vínculo | 2 | 2 |
| 8. Perfil e senha | 3 | 3 |
| 9. Desativação de contas | 4 | 4 |
| 10. Permissões | 3 | 3 |
| 11. Celular | 1 | 1 |
| **Total** | **53** | **53** |
{{/tabela}}

Os 53 casos de teste foram aprovados em todas as execuções realizadas na versão final, com cerca de 80 segundos cada uma, o que indica que o resultado não depende de variações de tempo de resposta. A suíte também foi executada antes de cada publicação de uma nova versão no Azure. O código da suíte faz parte do repositório do projeto, na pasta "tests", e pode ser executado novamente a qualquer momento com um único comando.

#### 3.2.2 Avaliação da extração multimodal

Para avaliar a extração, foi elaborada uma guia de solicitação fictícia, com os dados de um veterinário, de um tutor, de um paciente, do exame e do histórico clínico, apresentada em dois formatos, imagem PNG e PDF. O mesmo pedido foi gravado em áudio, no formato WAV, com voz sintética, ditando os dados como faria um veterinário em uma mensagem. Cada arquivo foi enviado cinco vezes à API do sistema, com o modelo gemini-3.8-flash. Em cada execução, os 16 campos devolvidos foram comparados aos valores esperados; nos campos ausentes do documento, como o e-mail do tutor, e, no áudio, também o e-mail e o telefone do veterinário, o acerto consistia em devolver o campo vazio, sem inventar valores. Na comparação, foram desconsideradas diferenças de maiúsculas, acentos e formatação; os telefones foram comparados pelos dígitos e a descrição clínica, pela presença dos termos essenciais. O conteúdo da guia, a transcrição do áudio e os valores esperados encontram-se no Apêndice C. Os tempos foram medidos a partir do computador de desenvolvimento e incluem o envio do arquivo pela internet e o processamento pelo Gemini. A @tab:extracao resume os resultados.

{{tabela id="extracao" titulo="Resultados da extração de dados com o Gemini" fonte="Elaborado pelo autor (2026)." larguras="4,2.4,3.2,3,3.4"}}
| Tipo de entrada | Execuções | Campos corretos | Tempo médio (s) | Tempo mín.–máx. (s) |
| Foto (PNG) | 5 | 80 de 80 | 6,8 | 4,6–9,5 |
| PDF | 5 | 80 de 80 | 6,8 | 6,1–8,5 |
| Áudio (WAV) | 5 | 80 de 80 | 7,0 | 6,4–7,8 |
| **Total** | **15** | **240 de 240** | **6,9** | **4,6–9,5** |
{{/tabela}}

Todos os campos foram extraídos corretamente nas 15 execuções, inclusive os vazios, e o tempo de resposta ficou entre 4,6 e 9,5 segundos, compatível com o uso durante a abertura de uma solicitação. Esses resultados indicam a viabilidade da abordagem, mas devem ser lidos com cautela: a guia utilizada é digitada e bem enquadrada, e o áudio foi gerado por voz sintética, sem ruído. Guias manuscritas, fotos com pouca luz ou inclinadas e áudios gravados em ambientes ruidosos tendem a reduzir a taxa de acerto, e o risco de alucinação apontado por Pal e Sankarasubbu (2024) não desaparece. Por isso, o sistema mantém a revisão obrigatória dos dados pelo usuário antes da criação da solicitação, e a avaliação sistemática com guias reais é indicada como trabalho futuro. Durante a validação, o sistema publicado passou a usar o modelo gemini-3.5-flash-lite, pelo motivo descrito na seção 3.2.3; a medição desta seção foi feita com o gemini-3.8-flash e não foi repetida com o novo modelo.

#### 3.2.3 Problemas encontrados e correções

Os testes revelaram problemas que não eram aparentes durante o desenvolvimento das funcionalidades isoladas. O @qua:correcoes reúne os principais, com a causa identificada e a correção aplicada.

{{quadro id="correcoes" titulo="Problemas encontrados nos testes e correções aplicadas" fonte="Elaborado pelo autor (2026)." larguras="5,5,6"}}
| Problema identificado | Causa | Correção aplicada |
| Erro ao criar solicitação com tutor, paciente ou veterinário ainda não cadastrados | As chaves estrangeiras eram preenchidas antes de os registros relacionados receberem identificador | Uso das propriedades de navegação do Entity Framework Core, que define a ordem correta de gravação |
| Segundo laudo para a mesma solicitação não era barrado | A verificação dependia de um relacionamento que não era carregado na consulta | Consulta explícita ao laudo da solicitação antes da emissão |
| Datas exibidas com três horas de diferença | As datas em UTC eram devolvidas sem indicação de fuso | Conversão que marca as datas como UTC na leitura do banco; PDF no horário de Brasília |
| Extração por IA indisponível | O modelo do Gemini inicialmente configurado foi descontinuado pelo fornecedor | Adoção de um modelo atual, definido por configuração |
| Falha ao interpretar a resposta da IA | O modelo devolvia números em campos esperados como texto, como o peso | Leitura tolerante da resposta e mensagem de erro amigável |
| Extração por IA indisponível no sistema publicado | O gemini-3.8-flash passou a responder com erro de excesso de demanda (HTTP 503) ou a não responder | Novas tentativas automáticas, tempo limite com mensagem clara e troca, pela configuração, para o gemini-3.5-flash-lite |
| Estoque nunca era descontado | Não havia tela para vincular os insumos aos tipos de exame | Diálogo de insumos consumidos na tela de tipos de exame |
| Solicitação podia ser concluída sem laudo, sem baixa de estoque | A atualização de status aceitava qualquer estado, inclusive Concluído | Concluído passou a ser atingido somente pela emissão do laudo; o status só avança, na interface e na API |
{{/quadro}}

O problema do estoque ilustra a importância dos testes de ponta a ponta: o desconto automático estava implementado e funcionava na API, mas, sem uma tela para configurar o consumo de cada exame, ele nunca seria acionado por um usuário real. A falha só foi percebida ao percorrer o fluxo completo pela interface. Já a possibilidade de concluir uma solicitação sem laudo foi identificada durante a preparação das telas para este documento; após a correção, o roteiro de testes passou a verificar que a etapa Concluído não é oferecida na mudança de status, para que o problema não volte a ocorrer.

#### 3.2.4 Validação com a patologista colaboradora

A validação, terceiro mecanismo descrito na seção 2.5, foi realizada com a médica veterinária patologista colaboradora, que utilizou o sistema publicado, descrito na seção 3.1.12, na rotina do seu laboratório, em um computador, registrando exames reais. Os dados desses exames não foram coletados para este trabalho: dele constam apenas as observações e as respostas da profissional.

A validação ocorreu em duas etapas. Na primeira, a patologista configurou o laboratório e percorreu o fluxo completo, do registro da solicitação à emissão do laudo, e apontou o que dificultava o seu trabalho. A partir desses apontamentos, foram implementadas as melhorias resumidas no @qua:apontamentos, todas cobertas pelo roteiro de testes automatizados e publicadas no Azure. Algumas melhorias foram propostas pelo autor durante a análise dos apontamentos, como a recusa da amostra, o cancelamento e a reabertura de solicitações e a reorganização do painel, e foram avaliadas pela patologista na segunda etapa, em que ela voltou a usar o sistema, já com as melhorias, nos exames do laboratório.

{{quadro id="apontamentos" titulo="Apontamentos da patologista colaboradora e melhorias implementadas" fonte="Elaborado pelo autor (2026)." larguras="6.5,9.5"}}
| Apontamento | Melhoria implementada |
| Montar os campos e os valores de referência de cada exame toma tempo; os exames mais frequentes seguem sempre a mesma estrutura | Cinco exames padrão já cadastrados, com laudo estruturado em campos, valores de referência e unidades, impresso em tabelas no PDF (seções 3.1.6 e 3.1.9) |
| Nas listas de UF, digitar o nome ou parte do estado não filtrava as opções | Campo de UF com busca por sigla ou nome, em todos os formulários |
| Era possível clicar em criar a solicitação com campos obrigatórios vazios, e o campo de exame ficava inválido sem opções para escolher | Botão habilitado apenas com os obrigatórios preenchidos e aviso quando não há exame cadastrado |
| Dados errados recebidos do veterinário, como o peso ou o nome do animal, não podiam ser corrigidos | Correção dos dados da solicitação pelo laboratório, antes da emissão do laudo |
| Os indicadores do painel não levavam às telas correspondentes | Painel reorganizado com as solicitações ativas, alertas e atalhos para as listas filtradas (seção 3.1.10) |
| Proposta do autor, avaliada pela patologista | Recusa da amostra com motivo, cancelamento e reabertura de solicitações (seção 3.1.9) |
{{/quadro}}

Ao final, a patologista respondeu ao questionário do Apêndice A, que reúne o perfil e a rotina do laboratório, as estimativas de tempo das principais tarefas antes e com o uso do sistema, as afirmações em escala de Likert, agrupadas pelos construtos do TAM, e perguntas abertas. Segundo as respostas, ela atua como patologista clínica veterinária há 2 a 5 anos, em um laboratório que recebe mais de 100 exames por semana, entre os quais os mais frequentes são o hemograma, os bioquímicos, a urinálise, a citologia e o coproparasitológico, os mesmos cinco exames cadastrados como padrão no sistema. Antes do LabPat, as solicitações chegavam ao laboratório em guias de papel, não havia registro centralizado das solicitações e do seu andamento, e o estoque era controlado em uma folha de papel, com a contagem manual dos insumos duas vezes por semana. A @tab:tempos apresenta as estimativas de tempo informadas por ela.

{{tabela id="tempos" titulo="Tempo médio estimado pela patologista para as tarefas do laboratório" fonte="Elaborado pelo autor (2026), com base nas respostas da patologista colaboradora." larguras="8.5,3.75,3.75"}}
| Tarefa | Processo anterior (min) | Com o LabPat (min) |
| Registrar uma solicitação (digitação manual) | 10 a 15 | 2 a 4 |
| Registrar uma solicitação a partir da foto ou do PDF da guia | 10 a 15 | 1 |
| Redigir o laudo de um hemograma | 15 | 5 |
| Redigir o laudo de um bioquímico ou de uma urinálise | 15 | 3 |
| Localizar uma solicitação e informar o andamento | 25 | 4 |
| Conferir o estoque de insumos | 120 | 3 |
{{/tabela}}

As maiores reduções estimadas estão na conferência do estoque, de cerca de duas horas para 3 minutos, e na localização de uma solicitação para informar o andamento, de 25 para 4 minutos, seguidas da redação dos laudos, que passou de 15 para 5 minutos no hemograma e de 15 para 3 minutos no bioquímico e na urinálise. Como a conferência do estoque era feita duas vezes por semana, a patologista estimou uma economia de cerca de quatro horas semanais apenas nessa tarefa, e relatou que o tempo ganho na redação dos laudos tem sido usado para realizar mais exames e para discussões de casos clínicos e reuniões internas da equipe. No registro da solicitação a partir da foto ou do PDF da guia, o tempo estimado passou de 10 a 15 minutos, quando os dados eram transcritos à mão, para cerca de 1 minuto. Quanto à extração, ela relatou que, em geral, não foi preciso corrigir os dados preenchidos, exceto em fotos de guias manuscritas com letra ilegível. Sobre o acompanhamento, relatou que os contatos de veterinários e tutores para perguntar sobre o andamento dos exames eram frequentes e obrigavam a interromper a rotina e que, com a consulta pelo código, deixaram de ocorrer, pois eles passaram a acompanhar o exame por conta própria.

Nas afirmações do questionário, todas as respostas foram de concordância (4 ou 5). As médias por construto foram as seguintes: utilidade percebida, 5,0; facilidade de uso, 4,3; entrada por IA, 4,3; transparência e privacidade, 5,0; e intenção de uso, 5,0. As notas 4 foram atribuídas à facilidade de aprendizado e à clareza das telas, à redução da digitação pela IA e à intenção de usar o envio por áudio; a clareza do painel quanto ao que precisa ser feito no dia recebeu nota 5.

Nas perguntas abertas, a patologista indicou os exames padrão com valores de referência como a melhoria que fez mais diferença, pois, segundo ela, “reduzimos erros por digitação [...] e ganhamos tempo (pois digitamos apenas o resultado)”. Destacou também o controle de estoque e a redução dos erros de digitação nos laudos, causados pelo cansaço e pela repetição. Como ponto a melhorar, e única funcionalidade que sentiu falta, apontou a possibilidade de editar a estrutura dos modelos de laudo e de criar novos modelos estruturados, que é proposta como trabalho futuro na seção 3.3.

#### 3.2.5 Análise dos resultados

Em relação à padronização das informações, o sistema passou a exigir, em toda solicitação, os mesmos dados mínimos (tipo de exame, tutor, paciente e veterinário solicitante com CRMV válido), registrados de forma estruturada e reaproveitados nas solicitações seguintes do mesmo laboratório, o que reduz a dependência de mensagens livres para a abertura do pedido. Os exames padrão estenderam essa padronização ao próprio laudo: os campos, as referências e as unidades passaram a ser os mesmos em todos os laudos de um exame, e o patologista digita apenas os resultados. O acompanhamento do exame deixou de depender de contatos individuais: cada mudança de status fica registrada com data e responsável, e o andamento pode ser consultado pelo código público.

Quanto à qualidade da extração pelo Gemini, a medição realizada mostrou acerto em todos os campos da guia de teste nos três formatos, em poucos segundos, o que responde positivamente, dentro das limitações discutidas, à segunda questão de pesquisa. Na validação, com guias reais, a patologista relatou que, em geral, não foi preciso corrigir os dados extraídos, exceto em fotos de guias manuscritas com letra ilegível, o que reforça a importância da revisão humana prevista no sistema. Os testes funcionais automatizados confirmaram ainda, pela interface, o isolamento entre laboratórios e o controle de acesso por perfil, requisitos essenciais para a operação de vários laboratórios na mesma plataforma, e a minimização dos dados expostos na consulta pública, relacionada à terceira questão de pesquisa.

A primeira e a terceira questões de pesquisa tratam da redução do esforço operacional e da transparência percebidas. A validação mostrou, em primeiro lugar, que o uso real revela necessidades que não aparecem nos testes com dados fictícios: os apontamentos da patologista levaram a mudanças no laudo, no formulário de solicitação, no painel e no ciclo de vida da solicitação. Na segunda etapa, com as melhorias implementadas, a patologista relatou ganho no trabalho do laboratório com o uso do sistema. Pelas suas estimativas (@tab:tempos), a redação dos laudos passou de 15 minutos para 3 a 5 minutos, a localização de uma solicitação para informar o andamento, de 25 para 4 minutos, e a conferência do estoque, de cerca de duas horas para 3 minutos. A utilidade percebida e a transparência e privacidade receberam média 5,0, e ela relatou que os contatos para perguntar sobre o andamento dos exames deixaram de ocorrer com a consulta pelo código. Esses resultados sustentam a hipótese quanto à redução do esforço e à transparência percebidas, com a ressalva de que se baseiam na percepção e nas estimativas de uma única profissional, e não em uma amostra de usuários nem em medições diretas de tempo.

### 3.3 Trabalhos futuros

A partir dos resultados obtidos e das limitações identificadas, propõem-se os seguintes trabalhos futuros:

a) avaliar a extração com guias reais, manuscritas ou fotografadas em condições variadas, e com áudios gravados por veterinários, medindo a taxa de acerto por campo, também com o modelo usado no sistema publicado;
b) medir, em um laboratório em operação, o tempo de abertura e de acompanhamento das solicitações e de redação dos laudos antes e depois da adoção do sistema, complementando as estimativas da patologista colaboradora;
c) ampliar a validação a outros laboratórios e a médicos veterinários solicitantes, com o questionário aplicado a uma amostra maior de usuários;
d) armazenar o arquivo original da guia junto à solicitação, para consulta posterior;
e) registrar o tipo de material enviado (sangue, tecido ou material de punção, por exemplo) e as condições de recebimento da amostra;
f) enviar avisos automáticos ao veterinário e ao tutor a cada mudança de status e na liberação do laudo, por e-mail ou aplicativo de mensagens;
g) permitir várias contas por laboratório, com papéis internos, como recepção, técnico e patologista, e trilha de auditoria por usuário;
h) implementar a recuperação de senha por e-mail;
i) permitir a retificação de laudos já emitidos, com controle de versões;
j) permitir que o laboratório edite a estrutura dos modelos de laudo e crie exames estruturados próprios, com seções e campos definidos por ele, como sugerido pela patologista colaboradora, e destacar automaticamente os resultados fora dos valores de referência;
k) adotar a assinatura digital dos laudos com certificado da Infraestrutura de Chaves Públicas Brasileira;
l) integrar o sistema aos equipamentos do laboratório e emitir etiquetas com código de barras para as amostras;
m) oferecer relatórios gerenciais de produtividade, de cumprimento de prazos e de consumo de insumos, além dos indicadores do painel.
