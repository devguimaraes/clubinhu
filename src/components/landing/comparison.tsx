"use client"; // Texto fixo: como arquivo estatico nao vai duas vezes no HTML.

import { cn } from "@/lib/utils";

const PLACES = ["Grupo de mensagem", "Rede social", "O Grupinho"] as const;

const ROWS = [
  {
    topic: "Achar aquela resposta do mês passado",
    cells: ["Rola até cansar", "O algoritmo enterrou", "No tópico, embaixo da pergunta"],
  },
  {
    topic: "Perguntar quanto cobrar",
    cells: ["O cliente está no grupo", "O cliente curtiu", "Só membro lê"],
  },
  {
    topic: "Quem escolhe o que você vê",
    cells: ["Quem fala mais", "O algoritmo", "Você"],
  },
  {
    topic: "Guru com método",
    cells: ["Um por semana", "Um a cada três posts", "Barrado pelo Pauta"],
  },
  {
    topic: "Bom dia com flor",
    cells: ["Às 6h40", "Em carrossel", "Ainda não aconteceu"],
  },
] as const;

/**
 * Tabela de verdade no desktop e blocos empilhados no celular. Os papeis
 * explicitos mantem a tabela para leitor de tela quando o `display` muda.
 */
export function Comparison() {
  return (
    <section
      id="diferenca"
      className="mx-auto max-w-[77.5rem] scroll-mt-16 px-4 pb-20 sm:px-6 sm:pb-28"
    >
      <h2 className="mb-8 max-w-3xl text-[clamp(2.375rem,5vw,3.75rem)] leading-none font-extrabold text-balance sm:mb-11">
        Mais um grupo? Não exatamente.
      </h2>
      <table role="table" className="block w-full text-left md:table">
        <caption className="sr-only">
          O Grupinho comparado com grupo de mensagem e rede social
        </caption>
        <thead role="rowgroup" className="max-md:sr-only md:table-header-group">
          <tr role="row">
            <td role="cell" className="w-[28%]" />
            {PLACES.map((place, index) => (
              <th
                key={place}
                role="columnheader"
                scope="col"
                className={cn(
                  "px-5 py-5 font-heading text-xl font-bold",
                  index === 2 &&
                    "rounded-t-3xl bg-brand-tomato text-2xl font-extrabold text-white"
                )}
              >
                {place}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="block md:table-row-group">
          {ROWS.map((row, rowIndex) => (
            <tr
              key={row.topic}
              role="row"
              className="block border-t py-5 md:table-row md:py-0"
            >
              <th
                role="rowheader"
                scope="row"
                className="block pb-3 font-heading text-xl leading-tight font-bold md:table-cell md:border-t md:py-5 md:pr-6 md:align-middle"
              >
                {row.topic}
              </th>
              {row.cells.map((cell, index) => {
                const isOurs = index === 2;
                return (
                  <td
                    key={cell}
                    role="cell"
                    className={cn(
                      "flex items-baseline justify-between gap-4 py-1.5 md:table-cell md:px-5 md:py-5 md:align-middle",
                      isOurs
                        ? "mt-2 rounded-xl bg-brand-tomato px-4 py-3 font-bold text-white md:rounded-none md:border-t md:border-white/25 md:text-lg"
                        : "text-muted-foreground max-md:px-4 md:border-t",
                      isOurs &&
                        rowIndex === ROWS.length - 1 &&
                        "md:rounded-b-3xl"
                    )}
                  >
                    <span aria-hidden="true" className="shrink-0 md:hidden">
                      {PLACES[index]}
                    </span>
                    <span className="max-md:text-right">{cell}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
