# WalkSAT — Landing Page v2

"Tudo que se move, sob controle."
Site estático (HTML + CSS + JS puro), sem build e sem dependências.
Paleta oficial: preto, azul, branco e cinza (vermelho só para alertas).
Azul da marca, tirado do ícone/splash do app WalkSAT: #013C9F → #0B367D → #1E293B.
Fonte única: Geist (o terminal de comandos usa Geist Mono).

## Rodar localmente

```powershell
python -m http.server 5500
```

Acesse http://localhost:5500 (ou abra o `index.html` direto no navegador).

## Estrutura

```
index.html      # página única
css/style.css   # sistema visual (tokens no :root)
assets/brand/   # logo oficial WalkSAT (ícone, nome, completa) e favicon
js/main.js      # todas as interações
```

## Seções

1. **Cidade viva (hero)**: uma simulação de frota em canvas, com ruas geradas, veículos andando, rastros, cercas virtuais e um radar girando. Mostra um feed de eventos ao vivo, e clicar em um veículo abre o cartão dele.
2. **Faixas de recursos**: duas faixas retas, uma embaixo da outra, correndo em sentidos opostos (azul da marca em cima, cinza-claro embaixo). Elas aceleram quando a pessoa rola a página.
3. **Um dia na central**: um roteiro guiado pela rolagem (06:00 → 23:59). A tela fixa troca de cena a cada horário.
4. **Comandos remotos**: um terminal interativo (WHERE#, STATUS#, RELAY,1#, RELAY,0#) com respostas simuladas. Um carro anda numa estrada acima do terminal e freia até parar quando o bloqueio é confirmado. Na primeira vez que o terminal aparece, ele roda um WHERE# sozinho.
5. **White-label**: um configurador onde o visitante digita o nome da empresa, escolhe a cor e o tema e vê o app mudar ao vivo.
6. **Módulos**: uma lista com uma prévia fixa ao lado, que mostra uma mini tela de cada módulo conforme a rolagem ou o mouse.
7. **Como começa**: no desktop a seção fica presa na tela e avança com a rolagem por três cenas (conversa, sua marca, central no ar). No celular as cenas trocam sozinhas.
8. **Contato**: formulário que abre o WhatsApp com a mensagem pronta.
9. **Rodapé**: frase da marca, colunas de links, WhatsApp e relógio de São Paulo.

## Onde editar

- **Cores e fontes**: variáveis no `:root` de `css/style.css`
- **WhatsApp**: constante `WHATSAPP` no topo de `js/main.js`
- **Nomes das cercas, eventos e comandos da simulação**: `FENCE_NAMES`, `RANDOM_EVENTS` e `COMMANDS` em `js/main.js`
