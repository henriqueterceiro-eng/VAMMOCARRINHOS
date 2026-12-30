# Voz do tour do IAgo

O treinamento começa a falar ao selecionar um tema. O botão Silenciar interrompe a fala e mantém as próximas etapas silenciosas; Ativar som retoma a explicação atual. A preferência é lembrada. A antiga opção Ouvir explicações foi substituída.

As 29 etapas usam uma única voz brasileira criada com Sound, com autorização do usuário. Os MP3 ficam em assets/audio/iago-training e são servidos como arquivos estáticos. A reprodução não gera inferência, não chama o backend e não depende das vozes nativas do sistema operacional.

Cada etapa tem um audioId estável, inclusive quando o perfil oculta menus. O manifesto iago-tour-voice.js liga a gravação ao texto e ao hash do roteiro. O teste local/iago-tour.test.cjs detecta gravações ausentes ou desatualizadas. Ao editar uma explicação, atualizar também a fala correspondente.

Os WAV e .dat originais ficam somente em output/voice-source, ignorado pelo Git. Nunca publicar as respostas privadas de download do Sound. local/build-iago-voice.cjs prepara os MP3 a partir dos originais já salvos; usa ffmpeg no PATH ou IAGO_FFMPEG. Ele normaliza volume, limita picos, remove silêncio nas extremidades e confere a decodificação dos arquivos antes de atualizar o manifesto.

O reprodutor libera o contexto de áudio na seleção normal do tema e cancela fontes pendentes na troca de etapa, ao silenciar e ao fechar. Logout e renovação de login encerram o contexto e abortam downloads. Uma falha de áudio mantém o texto e oferece Tentar ouvir; não troca para a voz robótica do navegador.

Validação: 42 verificações do tour no navegador, 19 de regressão do chat e testes Node de áudio, lições, chat, ativação por base e orçamento. APIs e identidades foram simuladas. Nenhuma escrita nem inferência em produção. Os 29 MP3 foram decodificados e medidos, sem saturação. O host não oferece entrada de áudio para avaliação auditiva; a entonação deve ser avaliada pela prévia da voz.
