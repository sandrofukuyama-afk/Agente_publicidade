"use client";

import { useState } from "react";

export function BotaoCopiar({ texto, rotulo = "Copiar" }: { texto: string; rotulo?: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(texto);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 1500);
      }}
      className="rounded-md border border-current/20 px-3 py-1 text-xs"
    >
      {copiado ? "Copiado ✓" : rotulo}
    </button>
  );
}
