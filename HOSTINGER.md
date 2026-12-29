# Publicar EL LOBO como Web App Node.js com MySQL

O armazenamento foi adaptado ao MySQL porque a Hostinger não garante uma pasta local persistente entre deploys de Web Apps Node.js. DATA_DIR não é mais utilizado. Não usar public_html ou hbuilds para armazenar dados de clientes.

## Configuração da aplicação na Hostinger

- Repositório: DiegodelPadua/projeto_barbearia_ellobo.
- Branch: codex/preparar-hostinger.
- Aplicação Express; Node.js 22.x ou 24.x; npm.
- Diretório raiz: ./ (o servidor entrega também a pasta frontEnd).
- Arquivo de entrada: backEnd/app.js. Se solicitar comando: npm start.
- Instalação na raiz: npm ci. O postinstall instala as dependências do back-end.
- Não há compilação do front-end. Se exigir comando de build: node --check backEnd/app.js.
- A porta vem de PORT, fornecida pelo serviço. O padrão local é 8080.
- Página inicial: /. Painel administrativo: /admin.html.

## As dez variáveis de ambiente

Preencher em Configurações de compilação → Editar → Variáveis de ambiente. Usar os dados reais do painel do banco, sem inserir credenciais no GitHub ou no chat.

| Chave | Valor |
| --- | --- |
| NODE_ENV | production |
| TZ | America/Sao_Paulo |
| JWT_SECRET | Chave aleatória com pelo menos 32 caracteres |
| ADMIN_EMAIL | Email para entrar no painel administrativo |
| ADMIN_PASSWORD | Senha administrativa NOVA com pelo menos 16 caracteres |
| DB_HOST | Nome do servidor MySQL mostrado no painel, sem presumir localhost |
| DB_PORT | Porta mostrada no painel (normalmente 3306) |
| DB_NAME | Nome completo do banco, incluindo o prefixo da conta |
| DB_USER | Nome completo do usuário MySQL |
| DB_PASSWORD | Senha do usuário MySQL; pode ser diferente de ADMIN_PASSWORD |

Gerar JWT_SECRET no terminal local com:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Remover DATA_DIR se estiver cadastrado. As senhas antigas do repositório público não devem ser reutilizadas. Em produção o login administrativo usa somente ADMIN_EMAIL e ADMIN_PASSWORD do ambiente.

Se o provedor oferecer TLS válido, habilitar DB_SSL=true. Não desabilitar a verificação do certificado. Para servidores MySQL caching_sha2_password sem TLS, o driver pode exigir DB_SERVER_PUBLIC_KEY com a chave pública RSA obtida e confirmada diretamente com o provedor; a recuperação automática de chave não é habilitada.

## O que acontece no primeiro início

A aplicação primeiro conecta ao banco e cria duas tabelas próprias, el_lobo_registros e el_lobo_meta, se ainda não existirem. O usuário MySQL precisa poder criar tabelas e executar SELECT, INSERT, UPDATE e DELETE nessas tabelas.

Os registros mantêm o formato esperado pelo front-end, mas ficam em coluna JSON do MySQL, não em arquivos do servidor. Clientes, colaboradores, serviços, horários, bloqueios e agendamentos usam o banco. Índices únicos garantem um email por cliente e um agendamento confirmado por data/horário, inclusive com vários processos.

Em banco novo, carrega somente serviços e horários do projeto uma única vez. Clientes, colaboradores, agendamentos e bloqueios começam vazios. Os JSON antigos não são apagados ou modificados, nem são importados automaticamente. Definir com o responsável se os registros antigos são de teste ou se precisam de migração ANTES da primeira implantação. Não implantar uma instalação vazia se for necessário importar os dados existentes para o mesmo banco: usar a importação descrita abaixo primeiro.

Novos deploys não recarregam os dados iniciais, não restauram serviços apagados e não sobrescrevem alterações feitas no painel.

## Importação opcional dos JSON existentes

Somente se houver registros que devam ser preservados. Fazer backup privado dos seis JSON e um backup do banco. Importar antes de iniciar a aplicação, em um banco EL LOBO ainda vazio. Não disponibilizar backups ou senhas no repositório público.

A pasta de backup precisa conter clientes.json, colaboradores.json, servicos.json, horarios.json, bloqueios.json e agendamentos.json. Validar primeiro, sem acessar o banco:

```sh
npm run importar-json -- --dir /caminho/do/backup-json
```

Configurar as variáveis DB_* no ambiente privado do computador que fará a importação. Se ele for externo à Hostinger, confirmar no provedor o acesso de rede e permitir somente o IP necessário. Não usar liberação ampla de IPs como padrão.

Para efetivar no destino vazio:

```sh
npm run importar-json -- --dir /caminho/do/backup-json --confirmar
```

O importador preserva os IDs e hashes bcrypt dos clientes, converte senhas de colaboradores em texto para hashes bcrypt e grava todos os registros em uma transação. Se houver conflito, reverte as inserções. Recusa importar sobre tabelas já inicializadas ou com registros. Não executa DROP, TRUNCATE, REPLACE nem limpa dados existentes. Nunca executar comandos manuais para contornar essa proteção em um banco com dados reais; nesse caso planejar a migração com backup e revisão.

## Primeira implantação e teste

1. Conferir branch, arquivo de entrada e as dez variáveis no resumo da Hostinger. Usar o domínio temporário para testes.
2. Definir se os dados antigos serão importados. Se sim, concluir a importação antes da primeira inicialização.
3. Implantar e abrir os logs. A mensagem de sucesso inclui "com persistência MySQL". O servidor não recebe pedidos antes de concluir a conexão e a inicialização.
4. Se houver erro de conexão, conferir DB_HOST, DB_PORT, DB_NAME, DB_USER e senha no painel privado. Confirmar com a Hostinger a conectividade entre o servidor da Web App e o servidor MySQL. Não presumir que a conexão de uma Web App é local; se precisar de acesso externo, usar somente o IP de saída confirmado pelo provedor.
5. Abrir /admin.html e entrar com as credenciais do ambiente. Conferir serviços e configurar dias e horários de atendimento. O padrão do projeto atende somente sexta-feira; ajustar antes de convidar clientes.
6. Criar dois clientes de teste. Testar reserva, Meus Agendamentos, reagendamento e cancelamento; um cliente não deve consultar ou alterar reservas de outro.
7. Conferir painel, bloqueios, lista de clientes e financeiro.
8. Executar um novo deploy e verificar que clientes, serviços, configurações e reservas permanecem no banco.
9. Confirmar backups e restauração do MySQL no plano. Só então vincular ellobobarbershop.com, conferir HTTPS e concluir a verificação de email do domínio. Não remover o site PHP/HTML antigo sem backup e sem confirmar a troca.

## Validação automatizada

A suíte de integração usa um servidor MySQL de teste explicitamente selecionado, cria bancos isolados com prefixo ellobo_test_ e os remove ao final. Nunca usa DB_NAME de produção. O usuário de teste precisa poder criar e remover esses bancos temporários. Não executar contra o servidor real da Hostinger.

```sh
TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=33316 TEST_DB_USER=usuario_teste TEST_DB_PASSWORD=senha_teste npm test
```

Para MySQL 8 com autenticação RSA sem TLS, usar TEST_DB_SERVER_PUBLIC_KEY_FILE apontando para a chave pública confirmada do servidor local de teste.

A suíte verifica páginas, login, cadastro, unicidade de emails, isolamento entre clientes, CRUD administrativo, bloqueios, horários, validação de disponibilidade, cancelamento, reagendamento, persistência após reinício, inicialização única e importação transacional. Doze pedidos concorrentes em duas instâncias resultam em apenas uma reserva confirmada.

As verificações locais não comprovam a conectividade com a conta Hostinger; essa etapa depende dos logs da primeira implantação. Nenhuma credencial real do usuário é utilizada nos testes.

## Proteção das rotas

- Públicas: cadastro/login, serviços, dias de atendimento e horários disponíveis. São necessárias para o fluxo do cliente.
- Com JWT de cliente ou administrador: listar e criar agendamentos, cancelar e reagendar. A listagem do cliente é filtrada no servidor e alterações verificam o proprietário da reserva.
- Exclusivas de administrador: listar clientes/colaboradores, consultar ou alterar bloqueios, alterar horários, criar/editar/remover serviços e remover agendamentos administrativamente.
- JWT exige assinatura HS256 válida, emissor e audiência do EL LOBO, ID válido, perfil cliente/admin e expiração de duas horas. Tokens anteriores a essa atualização exigem novo login.
- Respostas de clientes, colaboradores, bloqueios e agendamentos usam Cache-Control: no-store. A API não oferece CORS irrestrito; páginas e API devem ser acessadas pelo mesmo domínio.
- /admin.html continua sendo uma página pública de login. Os dados e ações administrativos são protegidos no servidor, independentemente do que o navegador mostre.
- Textos vindos de cadastros e da API são escapados antes de compor o HTML, evitando execução de código inserido em nomes, contatos e descrições.

Após implantar essa atualização, sair e entrar novamente nas contas. Nenhuma tabela ou registro é apagado pela atualização de autenticação.

Na instalação atual, o suporte da Hostinger confirmou DB_HOST=127.0.0.1 para a conexão interna. Manter conexões externas desativadas; não substituir o host por srv887.hstgr.io, destinado à conexão remota, sem orientação do provedor.

## Confirmação de novos agendamentos por email

O layout administrativo é responsivo e os botões de navegação abrem somente uma seção por vez. A mudança mantém a identidade preta/dourada e as ações existentes.

O envio de confirmação é opcional e permanece desligado por padrão. Para Gmail:

1. Na conta Google que será remetente, habilitar a verificação em duas etapas.
2. Abrir https://myaccount.google.com/apppasswords e criar uma senha de app para EL LOBO. Se essa opção não estiver disponível, verificar as políticas da conta Google ou utilizar uma caixa SMTP da Hostinger.
3. Cadastrar na Hostinger, nas variáveis privadas da Web App:

| Chave | Valor |
| --- | --- |
| EMAIL_ENABLED | true |
| SMTP_HOST | smtp.gmail.com |
| SMTP_PORT | 465 |
| SMTP_USER | Endereço Gmail que envia as mensagens |
| SMTP_PASS | Senha de app gerada pelo Google, sem os espaços de apresentação |
| EMAIL_ADMIN_TO | Endereço que receberá os alertas administrativos |

Não publicar a senha de app no GitHub ou enviá-la no chat. SMTP_USER pode ser o mesmo endereço de EMAIL_ADMIN_TO. Não alterar ADMIN_PASSWORD ou DB_PASSWORD para configurar emails. Para uma caixa Hostinger, usar o servidor e a porta SMTP confirmados pelo provedor (465 com TLS ou 587 com STARTTLS).

O deploy cria a tabela adicional el_lobo_emails, sem remover ou alterar os registros da agenda. Com o envio habilitado e os campos SMTP válidos, um novo agendamento confirmado insere dois avisos na mesma transação: um para o cliente e outro para o administrador. O email inclui serviço, data, horário, valor e código; o aviso administrativo também inclui nome e telefone do cliente.

A fila é processada a cada cinco segundos. Falhas SMTP não cancelam reservas; há até cinco tentativas por mensagem, com espera crescente. A fila persiste entre deploys e usa uma trava temporária para evitar processamento simultâneo por vários servidores. Como em filas de entrega pelo menos uma vez, uma interrupção após o servidor SMTP aceitar a mensagem e antes de salvar o resultado pode causar repetição. O aceite SMTP não garante chegada à caixa principal; verificar Spam e limites da conta Gmail.

Emails desativados não geram avisos retroativos quando o envio é ativado. Cancelamentos e reagendamentos continuam funcionando, mas não geram emails nesta versão, que confirma apenas novas reservas. Para habilitar com segurança, concluir a configuração SMTP, implantar e realizar um agendamento de teste com um endereço próprio; verificar as duas caixas e os logs da aplicação. Se SMTP estiver incompleto, a aplicação mantém o envio desligado e informa isso nos logs, preservando o funcionamento da agenda.

A fila pode ser inspecionada pelo phpMyAdmin, na tabela el_lobo_emails, pelos campos estado, tentativas e ultimo_erro. Os logs registram apenas códigos de falha, sem senhas ou conteúdo das mensagens. Estados possíveis: pendente, processando, enviado e falhou.

## Contato, busca e exclusão no administrador

Em Agendamentos, cada reserva com telefone válido tem um botão WhatsApp que abre uma nova aba com mensagem pronta. O administrador revisa e envia manualmente. Telefones nacionais precisam de DDD e recebem o código 55; números internacionais devem informar + e o código do país. Telefone inválido não gera link.

Em Clientes, a busca filtra por nome (sem diferenciar maiúsculas ou acentos) ou telefone (ignorando máscara), mostra a contagem e permite limpar o filtro. A busca utiliza somente os dados já obtidos pela sessão administrativa, sem criar uma API pública de clientes.

Excluir serviços, excluir bloqueios e remover agendamentos exige confirmação contextual com nome ou data/horário e aviso de irreversibilidade. Cancelar a confirmação não envia requisição de exclusão. Esta atualização não requer variáveis ou alterações no banco.

## Experiência de escolha e agendamentos do cliente

Os campos de serviço, data e horário usam uma janela de escolhas no estilo do site, com folha inferior no celular, busca para listas longas e navegação por teclado. Os select originais continuam sendo a fonte dos valores enviados e o fallback quando dialog não é suportado. A validação obrigatória abre a janela do campo faltante; o reset do formulário atualiza o texto dos botões.

Corte Masculino tem destaque de especialidade; Corte Simples foi acrescentado aos cards de apresentação. A primeira inicialização desta versão renomeia somente serviços do catálogo com nome Pezinho para Acabamento, mantendo IDs, preço, duração e todos os registros históricos de agendamento. Uma chave em el_lobo_meta torna essa mudança pontual, sem reescrever o catálogo a cada deploy. Não é necessário alterar variáveis de ambiente.

Os agendamentos confirmados mantêm indicador verde com "Tá marcado!". As ações são "Bora remarcar?" e "Vai Ramelar?", acompanhadas de descrições explícitas de reagendamento e cancelamento e mantendo a confirmação antes de cancelar. Cancelados aparecem em estado neutro, sem botões de alteração.

## Mais de um serviço na mesma visita

Após cada reserva confirmada, o cliente vê "Bora fechar o visual?" com "Bora, mais um!" e "Hoje é só!". A primeira opção mantém a data, pede outro serviço e sugere o primeiro horário disponível depois do fim do atendimento anterior. A sugestão não é uma reserva: o cliente precisa confirmar novamente. Ao terminar ou fechar a janela, as reservas já feitas continuam confirmadas. Sem encaixe no dia original, é possível escolher outra data liberada sem perder o que já foi marcado.

Cada serviço permanece em uma reserva independente, com confirmação por email, cancelamento e reagendamento próprios conforme os recursos já configurados. Nenhuma nova variável de ambiente é necessária.

A disponibilidade passa a considerar a duração completa do serviço, interseções com bloqueios e o fim do expediente. Além da grade normal, oferece o término exato de reservas existentes como possibilidade de encaixe (por exemplo, 10h35 após um corte de 35 minutos às 10h). Reservas históricas sem duração válida usam o intervalo de trabalho como referência; nenhum registro antigo é apagado ou reescrito.

Consultas públicas podem enviar idServico para obter horários compatíveis com aquele serviço. A consulta de reagendamento usa idAgendamento, exige autenticação e confere o proprietário antes de ignorar a própria reserva no cálculo. O servidor repete a validação dentro da transação que grava a reserva, sob trava compartilhada entre instâncias, evitando sobreposições inclusive quando duas pessoas escolhem horários iniciais diferentes.

Conferir as durações dos serviços no painel antes de disponibilizar novos horários aos clientes. Durações novas/alteradas precisam ser minutos inteiros entre 1 e 1440. A nova trava usa somente uma chave adicional em el_lobo_meta; não exige criar banco ou configurar credenciais novamente.

## Trabalhar em uma data específica

Em Horários → Trabalhar numa data, escolher data, início, fim e intervalo e clicar em Liberar esta data. A configuração vale só naquele dia e substitui o expediente semanal daquela data; não muda a regra das outras semanas. Bloqueios continuam tendo prioridade. A lista permite editar a abertura ou Voltar ao padrão, com confirmação.

Na Agenda do Mês, selecionar o mês e clicar em um dia livre a partir de hoje abre a configuração com a data preenchida. Dias com reservas mantêm o atalho para os agendamentos. Datas abertas pontualmente ganham o indicador Atendimento extra. Para ajustar uma data que já tem reservas, usar diretamente o formulário em Horários.

Datas específicas são armazenadas no MySQL, no tipo expedientes da tabela já existente. Nenhuma nova variável ou tabela é necessária. A API /expedientes (GET, PUT /:data e DELETE /:data) é exclusiva de administradores e usa a mesma trava transacional da agenda. O servidor impede reduzir/remover um expediente quando isso deixaria reservas confirmadas fora do horário de atendimento. Nenhum agendamento é cancelado automaticamente.

A consulta pública /horarios inclui datasEspecificas futuras, sem campos privados. O cliente vê as aberturas na escolha de datas, mesmo quando estiverem fora do prazo comum de agendamento. A disponibilidade, a criação e o reagendamento consideram primeiro o expediente específico da data, depois o padrão semanal, respeitando durações e bloqueios.

Durante a verificação geral, o processamento da fila de email recebeu retry limitado de transações rejeitadas por deadlock na etapa de reserva do trabalho, antes de qualquer envio SMTP. O retry faz rollback e libera a conexão antes de tentar novamente, sem repetir uma mensagem já enviada.

## Somente a semana atual para clientes

O padrão é 1 semana de calendário, de segunda a domingo, usando America/Sao_Paulo. Não é uma janela móvel de sete dias: na sexta-feira, por exemplo, libera apenas até domingo; na segunda-feira, abre a nova semana automaticamente. Datas anteriores ao dia atual não entram na janela.

Em Horários → Prazo da agenda do cliente, o administrador pode configurar de 1 a 12 semanas, sempre contando a atual. A configuração persiste no MySQL, na chave janela-semanas de el_lobo_meta. O deploy cria somente o valor padrão quando ainda não houver configuração; não redefine ajustes já salvos e não exige variáveis novas.

Datas específicas abertas em Trabalhar numa data são exceções ao limite. Natal, Ano-Novo ou qualquer outra data futura explicitamente liberada continuam aparecendo fora da semana comum, respeitando os horários, bloqueios e duração dos serviços.

A API pública /horarios retorna janelaAgendamento e datasDisponiveis calculadas pelo servidor, sem cache. O cliente usa a mesma lista no agendamento e no reagendamento. Consultas de horários, criação e reagendamento verificam o prazo também no servidor; campos enviados pelo cliente não podem desativá-lo. A gravação revalida a regra sob a mesma trava transacional da agenda.

A API /configuracao-agenda (GET e PUT com semanas inteiro) é exclusiva do administrador. Consultas e operações feitas por administrador autenticado podem trabalhar fora da janela dos clientes, permitindo visualizar datas futuras na agenda do painel. Reservas futuras já existentes permanecem visíveis, confirmadas e canceláveis; reduzir o prazo não as remove. Novos agendamentos e alterações pelo cliente obedecem à janela vigente e às exceções explícitas.

## Curso de barbearia e interessados

A página /curso.html é acessível pelo menu Curso e pela chamada na página inicial. Apresenta Diego de Pádua como professor com mais de 10 anos de experiência e uma proposta introdutória sobre máquinas, tesouras, produtos e organização/higiene. Duração, formato e programação completa das aulas permanecem a combinar; não há anúncio de preço, certificação ou matrícula automática.

O guia público /materiais/guia-inicial-barbeiro-el-lobo.pdf tem sete páginas e está incluído no deploy. O script scripts/gerar-guia-curso.py permite regenerá-lo em um computador com Python, reportlab e as fontes DejaVu Sans; não é executado na hospedagem Node.js.

O formulário pede nome, WhatsApp com DDD, momento de aprendizagem e autorização explícita para contato sobre o curso. Email e mensagem são opcionais. Após registrar, mostra um link que abre o WhatsApp de Diego no número informado, +55 11 95175-2200, com mensagem pronta e envio manual. O clique registra WhatsApp aberto, sem afirmar envio ou leitura. A chave do formulário torna reenvios na mesma sessão idempotentes e permite corrigir os dados informados sem duplicar o cadastro.

No painel, Curso de Barbearia → Ver Interessados mostra contatos, mensagem, data de cadastro, situação e abertura registrada do WhatsApp. Permite abrir conversa, marcar como contatado, excluir mediante confirmação e alterar o destino/pausar novos cadastros. As APIs administrativas exigem JWT de administrador e não expõem a chave do formulário. Nenhum agendamento ou cadastro de cliente é criado ao demonstrar interesse no curso.

As contagens de acesso e clique no PDF são anônimas e deduplicadas por sessão de navegação/dia; não identificam a pessoa que apenas visita. O nome aparece somente depois do cadastro voluntário. Cliques no PDF não comprovam conclusão do download e abertura de WhatsApp não comprova mensagem enviada. Não são armazenados IP ou impressão digital do dispositivo para essas contagens. A página explica o uso dos dados e oferece a exclusão pelo contato da barbearia.

Os dados usam os tipos curso_interesses e curso_eventos na tabela MySQL existente, e as configurações usam el_lobo_meta. Não é necessário criar banco, tabela ou variáveis. O padrão é receber interessados no WhatsApp fornecido; o painel permite pausar quando necessário. O conteúdo do PDF é introdutório e não substitui orientação profissional, normas sanitárias ou os manuais dos equipamentos.

## Login de clientes com Google

O botão oficial “Continuar com Google” aparece no cadastro/login somente quando GOOGLE_CLIENT_ID está configurado. A aplicação usa Google Identity Services e valida o ID token no servidor com google-auth-library: assinatura, emissor, audiência, validade e email verificado. Nenhum Client Secret é necessário neste fluxo. A credencial Google permanece somente em memória no navegador durante a conclusão do acesso e não é registrada em logs nem gravada no MySQL.

No primeiro cadastro Google, nome e email vêm da identidade verificada e o cliente informa WhatsApp com DDD. Cadastros existentes precisam confirmar a senha do EL LOBO uma vez para vincular a conta, pois o cadastro antigo não verificava a propriedade do email. A vinculação preserva ID, telefone, nome e agendamentos. Depois, o identificador imutável sub do Google identifica a conta, mesmo se o email Google mudar. Uma conta local admite uma conta Google vinculada. Clientes Google não recebem uma senha fictícia. A senha tradicional continua funcionando para contas que já a possuíam.

A integração é exclusiva de clientes; não concede acesso administrativo. A sessão local mantém a validade atual de duas horas. Ao clicar em Sair, a sessão local é removida; o site não força uma nova entrada automática. A conta Google já conectada no dispositivo facilita a escolha, mas pode exigir confirmação/consentimento. Não há acesso silencioso a contas do navegador.

Ativação:

1. Acesse https://console.cloud.google.com/ e crie/selecione um projeto, por exemplo EL LOBO.
2. Abra Google Auth Platform (https://console.cloud.google.com/auth/overview). Se aparecer “Começar”/“Get started”, preencha nome EL LOBO, email de suporte e contato; escolha público externo para clientes com conta Google. Em modo de teste, adicione os emails de teste em Público-alvo/Audience. Para liberar aos clientes em geral, publique o aplicativo nessa área quando estiver pronto.
3. Em Clientes/Clients, clique em Criar cliente/Create client e selecione Aplicativo da Web/Web application.
4. Em Origens JavaScript autorizadas/Authorized JavaScript origins, adicione https://ellobobarbershop.com, sem caminho nem barra final. Adicione https://www.ellobobarbershop.com somente se também atender clientes nesse endereço. Cada origem usada precisa constar exatamente com seu protocolo e hostname. Não é necessário URI de redirecionamento para este fluxo de botão com callback JavaScript.
5. Copie o ID de cliente terminado em .apps.googleusercontent.com. Ele é público. Não envie nem adicione Client Secret ao site.
6. Na Hostinger (https://hpanel.hostinger.com/), abra Sites → Web Apps → o aplicativo EL LOBO → configurações/variáveis de ambiente e adicione GOOGLE_CLIENT_ID com esse ID. Preserve todas as variáveis atuais, especialmente as do MySQL e JWT. Salve e faça o deploy da branch codex/preparar-hostinger.
7. No domínio definitivo, teste um novo cliente Google: escolher a conta, informar WhatsApp uma vez, agendar e sair. Entre novamente e confira os agendamentos. Teste também uma conta antiga: confirme a senha do EL LOBO uma vez e depois entre novamente pelo Google.

Se o Google bloquear o acesso em modo de teste, confira o email cadastrado em Público-alvo → Usuários de teste. Se indicar origin_mismatch, confira a origem exata do endereço aberto no navegador. Se cancelar a escolha da conta ou se o SDK estiver indisponível, email e senha continuam disponíveis. A publicação do código por si só não ativa o OAuth: é necessário configurar o ID e validar o fluxo com uma conta Google real.

A tabela el_lobo_google é criada automaticamente no mesmo MySQL, com sub e cliente_id únicos. Nenhum dado de cliente ou agendamento é apagado. Testes usam certificados locais e um banco isolado; não acessam contas Google reais.

## Atualizações de segurança das dependências

Em 11/12/2026, a árvore foi atualizada para corrigir os alertas de proxy-addr, body-parser e qs: proxy-addr 2.0.8 em ambos os pacotes; body-parser 2.4.0 na raiz e 1.20.9 no backend; qs 6.17.2 em ambos. O backend permanece no Express 4 (4.22.3); o Express da raiz foi atualizado para 5.3.0. O override de qs usa a versão corrigida 6.17.2 ou compatível, porque o Express 4 restringe a faixa transitiva à série 6.16. Os lockfiles registram as versões exatas testadas.

As dependências não utilizadas googleapis e cors foram removidas. O login Google usa google-auth-library, que permanece instalado. As pastas node_modules deixaram de ser versionadas; o .gitignore existente já as ignora. No deploy, npm ci na raiz executa o postinstall e instala o backend com seu próprio lockfile. Não enviar pastas node_modules antigas junto com a aplicação.

Para verificar os dois conjuntos de dependências, execute npm audit na raiz e npm audit --prefix backEnd. Ambos retornaram zero vulnerabilidades conhecidas nessa data, após instalação limpa. Isso registra o resultado do catálogo de avisos naquele momento e não substitui futuras atualizações. A suíte HTTP inclui rejeição de JSON inválido, corpo excessivo, corpo comprimido excessivo e gzip inválido, conferindo que o processo continua atendendo depois de cada rejeição.

Para aplicar no site, implante novamente a branch codex/preparar-hostinger e execute uma nova análise de vulnerabilidades no painel da Hostinger depois da instalação. Não é necessário alterar variáveis, banco, domínio ou Google OAuth para esta atualização.

## Combos no agendamento

O catálogo oferece automaticamente Combo Corte Simples + Barba (40 minutos) e Combo Cabelo + Barba + Sobrancelha (45 minutos), usando Corte Simples como cabelo. Os preços são a soma dos componentes cadastrados, calculados em centavos no servidor. Com os valores atuais de Corte Simples R$50, Barba R$45 e Sobrancelha R$15, os combos custam R$95 e R$110. Alterar os serviços individuais atualiza os preços dos próximos agendamentos; as reservas antigas preservam seu valor e duração.

Os combos aparecem no seletor do cliente com valor e duração, e no painel de serviços como automáticos. Nome, preço e duração dos combos não são editáveis individualmente. Os componentes são identificados pelo nome normalizado (Corte Simples, Barba e Sobrancelha); o combo só é oferecido enquanto todos os seus componentes existem com preços válidos. Se um componente for excluído ou renomeado, o combo correspondente deixa de ser oferecido, sem apagar nem alterar reservas existentes. Não são criados serviços individuais ou preços padrão para substituir componentes ausentes.

Não é necessário cadastrar os combos manualmente nem executar migração: são derivados do catálogo MySQL, com IDs estáveis reservados fora da faixa dos IDs gerados para serviços comuns. A listagem, consulta de horários e confirmação na transação usam o mesmo catálogo. A confirmação refaz a soma e a validação de duração no servidor sob a trava da agenda; dados de preço/duração enviados pelo navegador não são aceitos como autoridade.

O cliente escolhe um horário inicial para um atendimento único e contínuo de 40 ou 45 minutos. O período inteiro deve estar livre, incluindo a parte que avança para o próximo horário da grade. Não é possível atravessar reservas, bloqueios ou o encerramento do expediente. Por exemplo, com outro atendimento às 10:30, nenhum desses combos pode iniciar às 10:00. Um combo de 40 minutos iniciado às 11:00 termina às 11:40, quando outro atendimento pode começar. A mesma regra vale ao reagendar e em tentativas concorrentes. Regras de semana e datas específicas continuam aplicadas.

Validação: 40 testes aprovados no banco isolado, incluindo soma automática, centavos, indisponibilidade de componentes, proteção dos combos, sobreposição, bloqueios, fechamento, concorrência, preço histórico e reinício. Teste de interface verifica ambos os combos, duração, consulta por ID, confirmação e painel em 320/375/768/1440px.

## Recuperação, alteração e visualização de senha

Na tela de login do cliente, “Esqueci minha senha” abre um formulário de email. Se o cadastro existir, a fila envia um link para https://ellobobarbershop.com/recuperar-senha.html. O endereço é fixo no servidor, sem usar o cabeçalho Host da requisição. O token aleatório de 32 bytes vale por 30 minutos, tem uso único e somente seu SHA-256 é guardado na tabela el_lobo_recuperacao. O token do link fica no fragmento do endereço (não é enviado em requisições da página nem como referenciador) e é removido do endereço pelo JavaScript após a leitura. Atualizar a página perde a credencial em memória; reabrir o link original do email permite continuar enquanto ele for válido.

Solicitações repetidas para a mesma conta têm intervalo de três minutos, persistido no MySQL. O retorno é igual para emails conhecidos e desconhecidos. Um novo link substitui o anterior. A fila ignora pedidos usados, substituídos ou expirados e remove o conteúdo sensível da mensagem após envio, expiração ou falha final. A senha nova não é enviada por email. A entrega usa a mesma configuração EMAIL_ENABLED/SMTP das confirmações; se estiver desativada ou incompleta, o formulário informa indisponibilidade sem prometer envio. Confira spam e o funcionamento do SMTP depois do deploy.

Na área logada do cliente, “Alterar senha” pede a senha atual e confirmação da nova. A troca usa exclusivamente o ID do cliente autenticado. Uma conta criada só com Google pode usar “Esqueci minha senha” para definir sua primeira senha pelo email, mantendo o acesso Google. Novas senhas exigem oito caracteres e no máximo 72 bytes UTF-8, compatível com bcrypt. Senhas existentes continuam aceitas pelo login, mesmo que anteriores à nova regra. Não remover espaços da senha digitada.

Toda recuperação ou troca incrementa versaoSenha na conta e revoga as sessões anteriores em todas as instâncias, inclusive sessões Google. Tokens antigos sem essa propriedade são tratados como versão zero para manter compatibilidade no deploy. O cliente faz login novamente. Uma troca também invalida links de recuperação pendentes. Administradores continuam com o acesso configurado pelas variáveis existentes; as rotas de senha são para clientes.

Os botões Mostrar/Ocultar aparecem em cadastro, login do cliente, senha de vinculação Google, formulários de troca/recuperação e login administrativo. Eles revelam somente o conteúdo digitado no campo, sem buscar a senha armazenada. A tabela de recuperação é criada automaticamente, sem novas variáveis obrigatórias ou alteração de dados de clientes/agendamentos.

Validação: 41 testes aprovados no MySQL isolado, com tokens concorrentes de uso único, expiração, cooldown, hashes, SMTP desativado, resposta genérica, senha atual, isolamento, revogação entre processos, acesso de conta Google e envio simulado pela fila. A interface foi verificada em 320/375/768/1440px, incluindo confirmação, Mostrar/Ocultar, diálogos, recuperação e nova entrada. Nenhum email real foi enviado pelos testes.

## Lembrete por email 30 minutos antes

O aplicativo verifica a cada cinco segundos os agendamentos confirmados cujo início ocorrerá nos próximos 30 minutos. Usa America/Sao_Paulo para interpretar data/horário, independentemente do fuso do processo ou do banco. Os instantes da fila são guardados em UTC. O email informa serviço, data, horário e link do site, com linguagem informal; o destinatário é o email atual do cadastro do cliente, com o email da reserva como alternativa para registros legados sem cadastro disponível. Nenhum lembrete adicional é enviado ao administrador.

A tabela el_lobo_lembretes é criada automaticamente no startup e identifica cada ocorrência pelo par agendamento/início UTC. Assim, verificações repetidas não reabrem lembretes enviados. Os agendamentos já existentes também são encontrados quando entram na janela dos 30 minutos. Reservas feitas com menos de 30 minutos de antecedência recebem o lembrete na próxima verificação, enquanto ainda não tiverem começado. Atendimentos que já começaram são ignorados.

Antes de chamar o SMTP, o trabalhador relê a reserva: cancelados, excluídos e horários antigos de reservas remarcadas tornam-se obsoletos. A nova ocorrência de uma remarcação tem seu próprio lembrete. Se o cliente voltar a uma ocorrência que havia ficado obsoleta sem envio, ela pode ser reativada; uma ocorrência já enviada não é repetida deliberadamente. O horário é conferido imediatamente antes do envio; uma mensagem já entregue ao SMTP não pode ser retirada se ocorrer cancelamento simultâneo ou posterior.

Travas e concessão de dois minutos permitem várias instâncias e retomada após interrupção. Falhas SMTP geram até cinco tentativas com espera progressiva, somente antes do início do atendimento. Message-ID estável ajuda a identificar repetições. Assim como a fila de confirmações, SMTP e MySQL não têm commit conjunto: uma interrupção após aceitação pelo SMTP e antes da gravação de enviado pode gerar uma repetição na retomada. Não há garantia de entrega exatamente uma vez.

A ativação usa EMAIL_ENABLED=true e os mesmos SMTP_HOST/PORT/USER/PASS/EMAIL_ADMIN_TO já configurados, sem novas variáveis ou serviços pagos. O processo Node.js precisa permanecer em execução. Se houver indisponibilidade, a retomada envia o aviso somente enquanto o atendimento ainda estiver por começar; não dispara lembretes de atendimentos passados. A verificação periódica e o provedor de email podem introduzir atraso, portanto 30 minutos é o momento previsto de disparo, não uma garantia do minuto de chegada à caixa postal.

Validação: 45 testes aprovados em MySQL isolado, incluindo fuso/virada do dia, limite exato dos 30 minutos, reservas em cima da hora, destinatário atualizado, SMTP desativado, idempotência, duas instâncias, falha/tentativa, interrupção, cancelamento, exclusão, remarcação, reativação e atendimento expirado. Os testes usam SMTP simulado e não enviam emails reais. Após implantar, manter SMTP ativo e conferir a entrega de um atendimento de teste futuro.

## Agendamento pelo administrador e cadastro presencial

Em Agendamentos, consultar uma data e tocar em “Agendar aqui” num horário livre abre a reserva com data/horário preenchidos. “+ Agendar cliente” também abre o formulário. O administrador escolhe um cliente existente com busca por nome/telefone ou cadastra quem chegou agora. Nome é obrigatório; WhatsApp com DDD e email são opcionais. Nenhuma senha fictícia, email inventado ou sessão de cliente é criada. O cadastro sem email usa NULL no índice de unicidade, permitindo vários clientes presenciais sem endereço.

A API POST /clientes/presencial é exclusiva de administradores. Um email já cadastrado identifica o cadastro existente, sem sobrescrever nome/telefone; o painel exige conferir a seleção e confirmar novamente. O cliente pode definir sua senha posteriormente por recuperação de email, caso tenha informado endereço válido. Um cadastro sem senha precisa definir a senha pelo email antes de vincular Google. Cadastro presencial não concede perfil administrativo.

A consulta de horários usa o serviço escolhido e JWT administrativo, respeita duração completa, combos, bloqueios e expediente; o administrador mantém a possibilidade de consultar fora da janela pública. A confirmação usa a mesma transação/trava das reservas comuns. Um conflito mantém o cliente recém-cadastrado selecionado para escolher outro horário, evitando recriá-lo no reenvio. Ao concluir, o painel abre a agenda do dia e atualiza os indicadores. Emails de confirmação/lembrete usam o cadastro fornecido; se não houver email, nenhum destinatário fictício é usado.

## Faturamento por período

O responsável escolheu somar agendamentos confirmados. Não representa confirmação de pagamento: inclui reservas futuras dentro do período, exclui cancelados e usa o preço registrado na reserva, sem substituir por alterações posteriores no catálogo. Soma e agrupamentos são calculados em centavos no servidor.

Os cards do painel mostram dia, semana (segunda a domingo) e mês atuais no fuso America/Sao_Paulo. O card Faturamento abre filtros inclusivos de data inicial/final, atalhos Hoje/Esta semana/Este mês/Este ano e consulta de qualquer ano completo pelo número do ano. Mostra total, quantidade de confirmados, valor médio e resumo por mês ou por dia. Agrupamentos listam períodos com reservas; intervalos vazios são apresentados explicitamente.

GET /faturamento e GET /faturamento/resumo exigem administrador e não são armazenados em cache. O relatório retorna somente valores agregados, sem nomes/emails de clientes. Visitantes e clientes comuns não acessam faturamento nem cadastro presencial. Nenhuma tabela ou variável nova é necessária. A declaração duplicada antiga do dashboard foi substituída por uma única função, com valores financeiros fornecidos pelo backend.

Validação: 48 testes aprovados, incluindo autorização, cadastro com contatos opcionais, email repetido, conflito por duração, preço histórico, cancelamentos, intervalo inclusivo, agrupamentos, centavos, virada do ano e semana/fuso. Playwright verificou os fluxos de reserva presencial e filtros financeiros em 320/375/768/1440px, sem rolagem horizontal e com tratamento de conflito sem duplicar cadastro. Nenhum cliente ou agendamento real foi criado pelos testes.
