import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { h, img, renderizar, dataUri, caber, largo, type No } from "./artes";
import type { Criacao } from "./agentes";

/** Loja (opcional, salva uma vez na Conta): nome e/ou logo para o topo das artes. */
export type Marca = { nome: string | null; logo: Buffer | null };

const N = {
  azul: "#1e6bff",
  ciano: "#38b6ff",
  brilho: "0 0 22px #38b6ff, 0 0 60px #1e4dff",
  amarelo: "#FFD400",
  vermelho: "#E60012",
  branco: "#FFFFFF",
};

/** Fundo: raios de luz saindo do produto, manchas de brilho, estrelinhas e moldura neon. */
function fundoBrilhante(L: number, A: number, cy: number) {
  const cx = L / 2;
  const R = Math.hypot(L, A);
  let raios = "";
  const n = 28;
  for (let i = 0; i < n; i += 2) {
    const a1 = (2 * Math.PI * i) / n;
    const a2 = (2 * Math.PI * (i + 1)) / n;
    raios += `<polygon points="${cx},${cy} ${cx + R * Math.cos(a1)},${cy + R * Math.sin(a1)} ${cx + R * Math.cos(a2)},${cy + R * Math.sin(a2)}"/>`;
  }
  let estrelas = "";
  let x = 7;
  const aleatorio = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 26; i++) {
    const px = aleatorio() * L;
    const py = aleatorio() * A;
    const t = (4 + aleatorio() * 10) * (L / 1080);
    estrelas += `<path transform="translate(${px.toFixed(0)},${py.toFixed(0)})" d="M0,${-t * 2} L${t * 0.35},${-t * 0.35} L${t * 2},0 L${t * 0.35},${t * 0.35} L0,${t * 2} L${-t * 0.35},${t * 0.35} L${-t * 2},0 L${-t * 0.35},${-t * 0.35}Z" fill="#fff" opacity="${(0.35 + aleatorio() * 0.6).toFixed(2)}"/>`;
  }
  const m = L * 0.012;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}">
<defs>
<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#040838"/><stop offset="0.45" stop-color="#0b25a8"/><stop offset="1" stop-color="#050c4a"/></linearGradient>
<radialGradient id="g" cx="${cx / L}" cy="${cy / A}" r="0.55"><stop offset="0" stop-color="#6fc3ff" stop-opacity="0.75"/><stop offset="0.5" stop-color="#1e5bff" stop-opacity="0.25"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="r" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ff2a6a" stop-opacity="0.45"/><stop offset="1" stop-color="#ff2a6a" stop-opacity="0"/></radialGradient>
<filter id="b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${m * 1.4}"/></filter>
</defs>
<rect width="${L}" height="${A}" fill="url(#f)"/>
<g fill="#9fd4ff" opacity="0.10">${raios}</g>
<rect width="${L}" height="${A}" fill="url(#g)"/>
<ellipse cx="${L * 0.95}" cy="${A * 0.06}" rx="${L * 0.35}" ry="${L * 0.25}" fill="url(#r)"/>
<ellipse cx="${L * 0.05}" cy="${A * 0.9}" rx="${L * 0.4}" ry="${L * 0.3}" fill="url(#r)"/>
${estrelas}
<rect x="${m}" y="${m}" width="${L - 2 * m}" height="${A - 2 * m}" rx="${m * 2.5}" fill="none" stroke="#38b6ff" stroke-width="${m * 1.2}" filter="url(#b)"/>
<rect x="${m}" y="${m}" width="${L - 2 * m}" height="${A - 2 * m}" rx="${m * 2.5}" fill="none" stroke="#bfe6ff" stroke-width="${m * 0.35}"/>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/** Monta a arte por cima do fundo brilhante. */
function palco(L: number, A: number, cyBrilho: number, conteudo: No) {
  return h(
    "div",
    { width: L, height: A, position: "relative", fontFamily: "Noto" },
    img(fundoBrilhante(L, A, cyBrilho), { position: "absolute", top: 0, left: 0, width: L, height: A }),
    h("div", { position: "absolute", top: 0, left: 0, width: L, height: A }, conteudo),
  );
}

/** Moldura com borda neon. */
function neon(estilo: Record<string, string | number>, ...filhos: (No | string | null)[]) {
  return h(
    "div",
    { border: `5px solid ${N.ciano}`, boxShadow: N.brilho, borderRadius: 22, backgroundImage: "linear-gradient(135deg, #0d2399 0%, #050c45 100%)", ...estilo },
    ...filhos,
  );
}

function cabecalho(c: Criacao, marca: Marca, e: number) {
  const manchete = c.panfleto.manchete.toUpperCase();
  return h(
    "div",
    { justifyContent: "space-between", alignItems: "flex-start", gap: 30 * e },
    // Loja + nome do produto
    h(
      "div",
      { flexDirection: "column", flex: 1, gap: 14 * e },
      marca.logo
        ? img(dataUri(marca.logo), { maxHeight: 130 * e, maxWidth: 560 * e, objectFit: "contain" })
        : marca.nome
          ? h(
              "div",
              { fontFamily: "Dela", fontSize: largo(marca.nome, 560 * e, 72 * e), color: N.branco, textShadow: "0 0 16px #38b6ff" },
              marca.nome.toUpperCase(),
            )
          : null,
      h(
        "div",
        {
          fontFamily: "Dela",
          fontStyle: "italic",
          color: N.branco,
          fontSize: caber(c.titulo, 74 * e, 1.8 * e, 42 * e),
          lineHeight: 1.1,
          textShadow: "0 4px 0 #000, 0 0 24px #38b6ff, 0 0 48px #1e6bff",
        },
        c.titulo,
      ),
    ),
    // Selo grande (campanha) + desconto
    h(
      "div",
      { flexDirection: "column", alignItems: "flex-end", gap: 14 * e, transform: "rotate(-4deg)", maxWidth: 560 * e, flexShrink: 0, marginRight: 14 * e, marginTop: 10 * e },
      h(
        "div",
        {
          backgroundImage: "linear-gradient(180deg, #ffffff 0%, #ffe86a 100%)",
          border: `6px solid ${N.vermelho}`,
          borderRadius: 18 * e,
          padding: `${14 * e}px ${30 * e}px`,
          fontFamily: "Dela",
          fontSize: largo(manchete, 540 * e, 110 * e),
          color: "#111",
          lineHeight: 1,
          boxShadow: `0 0 0 ${6 * e}px #fff, 0 ${10 * e}px 0 #000, 0 0 ${50 * e}px #ff2a2a`,
        },
        manchete,
      ),
      c.desconto
        ? h(
            "div",
            {
              backgroundColor: N.vermelho,
              color: N.amarelo,
              border: `5px solid ${N.amarelo}`,
              borderRadius: 16 * e,
              padding: `${8 * e}px ${26 * e}px`,
              fontFamily: "Dela",
              fontSize: largo(c.desconto, 500 * e, 92 * e),
              boxShadow: `0 0 0 ${5 * e}px #fff, 0 ${8 * e}px 0 #000, 0 0 ${40 * e}px #ffd400`,
            },
            c.desconto,
          )
        : null,
    ),
  );
}

function cartoes(c: Criacao, e: number, largura: number) {
  return c.cartoes.slice(0, 4).map((k) =>
    neon(
      { alignItems: "center", gap: 22 * e, padding: `${16 * e}px ${22 * e}px`, width: largura },
      h(
        "div",
        {
          backgroundColor: N.branco,
          color: "#111",
          borderRadius: 12 * e,
          width: 120 * e,
          height: 84 * e,
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "Dela",
          fontSize: largo(k.rotulo, 100 * e, 40 * e),
          flexShrink: 0,
        },
        k.rotulo.toUpperCase(),
      ),
      h(
        "div",
        { flexDirection: "column", flex: 1 },
        h("div", { fontFamily: "Dela", color: N.amarelo, fontSize: largo(k.valor, largura - 210 * e, 56 * e), lineHeight: 1.1 }, k.valor),
        k.detalhe ? h("div", { color: N.branco, fontWeight: 700, fontSize: 28 * e }, k.detalhe) : null,
      ),
    ),
  );
}

function caixaPreco(c: Criacao, e: number, largura: number) {
  if (!c.preco) return null;
  return h(
    "div",
    {
      flexDirection: "column",
      width: largura,
      backgroundImage: "linear-gradient(180deg, #ffffff 0%, #fff3a0 100%)",
      border: `6px solid ${N.amarelo}`,
      borderRadius: 26 * e,
      padding: `${16 * e}px ${28 * e}px`,
      boxShadow: `0 0 ${40 * e}px #ffd400, 0 0 ${90 * e}px #ff9d00`,
    },
    h(
      "div",
      { justifyContent: "space-between", alignItems: "center" },
      c.preco_antigo
        ? h(
            "div",
            { flexDirection: "column", color: "#222", fontWeight: 900 },
            h("div", { fontSize: 26 * e }, "DE"),
            h("div", { fontSize: 40 * e, textDecoration: "line-through", textDecorationColor: N.vermelho }, c.preco_antigo),
          )
        : h("div", {}),
      h(
        "div",
        { backgroundColor: N.vermelho, color: N.branco, fontWeight: 900, fontSize: 36 * e, padding: `${6 * e}px ${20 * e}px`, borderRadius: 10 * e, transform: "rotate(-6deg)", boxShadow: "0 4px 0 #000" },
        "POR APENAS",
      ),
    ),
    h(
      "div",
      { fontFamily: "Dela", color: N.vermelho, fontSize: largo(c.preco, largura - 60 * e, 170 * e), textShadow: "0 4px 0 #7a0008", lineHeight: 1.05, justifyContent: "flex-end" },
      c.preco,
    ),
  );
}

function checklist(itens: string[], e: number) {
  return h(
    "div",
    { flexDirection: "column", gap: 14 * e, flex: 1 },
    ...itens.map((d) =>
      h(
        "div",
        { alignItems: "center", gap: 14 * e, color: N.branco, fontWeight: 700, fontSize: 34 * e },
        h(
          "div",
          {
            width: 44 * e,
            height: 44 * e,
            borderRadius: 44 * e,
            backgroundColor: N.amarelo,
            color: "#111",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 900,
            fontSize: 28 * e,
            flexShrink: 0,
          },
          "✓",
        ),
        d,
      ),
    ),
  );
}

function rodape(c: Criacao, e: number) {
  const t = c.contato ? `${c.chamada} · ${c.contato}` : c.chamada;
  return h(
    "div",
    {
      backgroundColor: N.amarelo,
      color: "#111",
      justifyContent: "center",
      fontWeight: 900,
      fontSize: Math.min(40 * e, (1900 * e) / (t.length * 0.62)),
      padding: `${18 * e}px ${30 * e}px`,
      borderRadius: 18 * e,
    },
    t,
  );
}

function fotoPrincipal(produto: Buffer, largura: number, altura: number) {
  return h(
    "div",
    { width: largura, height: altura, alignItems: "center", justifyContent: "center", backgroundImage: "radial-gradient(circle, rgba(170,225,255,0.85) 0%, rgba(56,140,255,0.45) 32%, rgba(0,0,0,0) 68%)" },
    img(dataUri(produto), { maxWidth: largura, maxHeight: altura, objectFit: "contain" }),
  );
}

/* ---------- Panfleto A4/A3 ---------- */

function artePanfleto(c: Criacao, produto: Buffer, extras: Buffer[], marca: Marca) {
  const L = 2480;
  const A = 3508;
  const e = 2.0; // escala (desenho pensado em 1240 px de largura)
  const temCartoes = c.cartoes.length > 0;
  return palco(L, A, A * 0.3, h(
    "div",
    { width: L, height: A, flexDirection: "column", fontFamily: "Noto", padding: `${50 * e}px ${50 * e}px ${42 * e}px`, gap: 24 * e },
    cabecalho(c, marca, e),
    h(
      "div",
      { gap: 26 * e, alignItems: "center" },
      fotoPrincipal(produto, temCartoes ? 640 * e : 1150 * e, 540 * e),
      temCartoes ? h("div", { flexDirection: "column", gap: 20 * e }, ...cartoes(c, e, 480 * e)) : null,
    ),
    extras.length
      ? h(
          "div",
          { gap: 24 * e, justifyContent: "center" },
          ...extras.slice(0, 3).map((x) =>
            neon(
              { width: 360 * e, height: 200 * e, alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff", overflow: "hidden" },
              img(dataUri(x), { maxWidth: 340 * e, maxHeight: 180 * e, objectFit: "contain" }),
            ),
          ),
        )
      : null,
    // Faixa amarela inclinada
    h(
      "div",
      {
        backgroundColor: N.amarelo,
        color: "#111",
        fontFamily: "Dela",
        fontSize: largo(c.panfleto.submanchete, 1000 * e, 54 * e),
        padding: `${12 * e}px ${30 * e}px`,
        justifyContent: "center",
        transform: "skewX(-10deg)",
        boxShadow: "0 6px 0 #000",
      },
      c.panfleto.submanchete.toUpperCase(),
    ),
    c.panfleto.urgencia.length
      ? h(
          "div",
          { gap: 18 * e, justifyContent: "center", flexWrap: "wrap" },
          ...c.panfleto.urgencia.map((u) => neon({ padding: `${10 * e}px ${24 * e}px`, color: N.branco, fontWeight: 900, fontSize: 32 * e }, u)),
        )
      : null,
    h("div", { flex: 1 }),
    h("div", { gap: 30 * e, alignItems: "flex-end" }, checklist(c.destaques.slice(0, 4), e), caixaPreco(c, e, 600 * e)),
    rodape(c, e),
  ));
}

export async function gerarPanfletoNeon(c: Criacao, produto: Buffer, extras: Buffer[], marca: Marca) {
  const png = await renderizar(artePanfleto(c, produto, extras, marca), 2480, 3508);
  const pdf = async (largura: number, altura: number) => {
    const doc = await PDFDocument.create();
    doc.setTitle(c.panfleto.manchete);
    const imagem = await doc.embedPng(png);
    doc.addPage([largura, altura]).drawImage(imagem, { x: 0, y: 0, width: largura, height: altura });
    return Buffer.from(await doc.save());
  };
  return {
    png,
    a4: await pdf(595.28, 841.89),
    a3: await pdf(841.89, 1190.55),
    previa: await sharp(png).resize(1240).jpeg({ quality: 85 }).toBuffer(),
  };
}

/* ---------- Post (4:5) e story (9:16) ---------- */

function arteSocial(c: Criacao, produto: Buffer, marca: Marca, largura: number, altura: number) {
  const vertical = altura / largura > 1.5;
  const e = 0.92;
  const cart = c.cartoes.slice(0, 4);
  return palco(largura, altura, vertical ? altura * 0.37 : altura * 0.4, h(
    "div",
    {
      width: largura,
      height: altura,
      flexDirection: "column",
      fontFamily: "Noto",
      padding: vertical ? "90px 46px 150px" : "38px 42px 34px",
      gap: vertical ? 34 : 14,
    },
    cabecalho(c, marca, e),
    fotoPrincipal(produto, largura - 92, vertical ? 760 : 500),
    cart.length
      ? h("div", { flexWrap: "wrap", gap: 14, justifyContent: "center" }, ...cartoes({ ...c, cartoes: cart }, vertical ? 0.78 : 0.66, (largura - 108) / 2))
      : null,
    h("div", { flex: 1 }),
    c.preco
      ? h("div", { justifyContent: "center" }, caixaPreco(c, vertical ? 0.9 : 0.72, vertical ? 760 : 560))
      : null,
    rodape(c, vertical ? 0.9 : 0.8),
  ));
}

export async function gerarPostNeon(c: Criacao, produto: Buffer, marca: Marca) {
  return renderizar(arteSocial(c, produto, marca, 1080, 1350), 1080, 1350);
}
export async function gerarStoryNeon(c: Criacao, produto: Buffer, marca: Marca) {
  return renderizar(arteSocial(c, produto, marca, 1080, 1920), 1080, 1920);
}
