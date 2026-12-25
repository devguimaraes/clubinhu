import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * Link do Next sem prefetch. Toda pagina e dinamica, entao cada link visivel
 * viraria uma chamada ao Worker: abrir o feed custava mais de 30.
 */
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}

export { useLinkStatus } from "next/link";
