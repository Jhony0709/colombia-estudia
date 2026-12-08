'use client';

/**
 * Dropdown: un menú que se abre desde un disparador (21/9), a la manera del de HeroUI.
 * SSOT: reference/03-ui/layout-y-componentes.md §4 (menús), tokens de `design-tokens`.
 *
 * Composición, como en HeroUI: `Dropdown` › `DropdownTrigger` + `DropdownMenu` ›
 * (`DropdownSection` ›) `DropdownItem`. El ítem admite `description`, `startContent`,
 * `endContent`, `shortcut` y `color="danger"`; el menú admite `onAction(key)` además del
 * `onSelect` de cada ítem.
 *
 * Por debajo es el `Menu` de Fluxus (plan/14-fluxus-web.md, fase 4): teclado (flechas,
 * Home/End, letra), foco, `Escape`, cierre al pulsar fuera, capa superior y colocación. El
 * disparador puede ir dentro de un `Tooltip`: Fluxus baja hasta el botón.
 *
 * Colores solo por token: un ítem `danger` tiñe el texto, no el bloque (§7: el rojo señala,
 * no grita).
 */

import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  Menu as FxMenu,
  MenuGroup,
  MenuItem as FxMenuItem,
  MenuItemRadio,
  MenuSeparator,
} from '@fluxus-ui/ui/react';

const MenuContext = createContext<{ onAction?: (key: string) => void }>({});

/** Una sección con `selectionMode="single"`: sus ítems son `menuitemradio`. */
const SelectionContext = createContext<boolean>(false);

// ─────────────────────────── raíz y disparador ───────────────────────────

export interface DropdownProps {
  children: ReactNode;
  /** Controlado, si hace falta; si no, el menú lleva su propio estado. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function hasTrigger(node: ReactNode): boolean {
  if (!isValidElement<{ children?: ReactNode }>(node)) return false;
  if (node.type === DropdownTrigger) return true;
  return Children.toArray(node.props.children).some(hasTrigger);
}

/** El disparador sin su envoltorio `DropdownTrigger`, aunque vaya dentro de un `Tooltip`. */
function unwrapTrigger(node: ReactElement<{ children?: ReactNode }>): ReactElement {
  if (node.type === DropdownTrigger) return Children.only(node.props.children) as ReactElement;
  const inner = Children.toArray(node.props.children).find(hasTrigger) as ReactElement<{
    children?: ReactNode;
  }>;
  return cloneElement(node, {}, unwrapTrigger(inner));
}

const PLACEMENT = {
  'bottom-start': 'bottom-start',
  'bottom-center': 'bottom-start',
  'bottom-end': 'bottom-end',
  'top-start': 'top-start',
  'top-center': 'top-start',
  'top-end': 'top-end',
} as const;

export function Dropdown({ children, open, onOpenChange }: DropdownProps) {
  const found: { trigger?: ReactElement; menu?: DropdownMenuProps } = {};
  Children.forEach(children, (child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return;
    if (child.type === DropdownMenu) found.menu = child.props as unknown as DropdownMenuProps;
    else if (hasTrigger(child)) found.trigger = unwrapTrigger(child);
  });
  const { trigger, menu } = found;
  if (!trigger || !menu) return null;
  const { 'aria-label': label, align = 'end', side = 'bottom', onAction, className } = menu;
  const vertical = side === 'top' ? 'top' : 'bottom';

  return (
    <MenuContext.Provider value={{ onAction }}>
      <FxMenu
        trigger={trigger}
        label={label}
        placement={PLACEMENT[`${vertical}-${align}`]}
        open={open}
        onOpenChange={onOpenChange}
        className={className}
      >
        {menu.children}
      </FxMenu>
    </MenuContext.Provider>
  );
}

/** Envuelve el botón que abre el menú: el hijo ES el botón. */
export function DropdownTrigger({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

// ─────────────────────────── menú ───────────────────────────

export interface DropdownMenuProps {
  /** Lo que anuncia el menú. Obligatorio: «menú» no dice de qué. */
  'aria-label': string;
  children: ReactNode;
  align?: 'start' | 'center' | 'end';
  side?: 'top' | 'bottom' | 'left' | 'right';
  /** Se llama con la `itemKey` del ítem elegido, además del `onSelect` del propio ítem. */
  onAction?: (key: string) => void;
  className?: string;
}

/** Lo lee `Dropdown`; no pinta nada por sí solo. */
export function DropdownMenu(_props: DropdownMenuProps) {
  return null;
}

// ─────────────────────────── sección ───────────────────────────

export interface DropdownSectionProps {
  title?: string;
  /** Una raya después de la sección. */
  showDivider?: boolean;
  children: ReactNode;
  /** `single`: los ítems son radios y uno está elegido (`selectedKey`). */
  selectionMode?: 'none' | 'single';
  selectedKey?: string | null;
  onSelectionChange?: (key: string) => void;
  /** `row`: los ítems en una fila (iconos, por ejemplo) en vez de en columna. */
  layout?: 'column' | 'row';
}

export function DropdownSection({
  title,
  showDivider = false,
  children,
  selectionMode = 'none',
  selectedKey = null,
  onSelectionChange,
  layout = 'column',
}: DropdownSectionProps) {
  const single = selectionMode === 'single';
  const grouped = title !== undefined || single || layout === 'row';
  return (
    <>
      {grouped ? (
        <MenuGroup
          label={title}
          value={single ? (selectedKey ?? '') : undefined}
          onValueChange={single ? onSelectionChange : undefined}
          layout={layout === 'row' ? 'row' : undefined}
        >
          <SelectionContext.Provider value={single}>{children}</SelectionContext.Provider>
        </MenuGroup>
      ) : (
        children
      )}
      {showDivider && <MenuSeparator />}
    </>
  );
}

/** La raya que separa lo ocasional de lo que no tiene vuelta atrás. */
export function DropdownSeparator() {
  return <MenuSeparator />;
}

// ─────────────────────────── ítem ───────────────────────────

export interface DropdownItemProps {
  /** La clave que recibe `onAction` del menú. */
  itemKey?: string;
  children: ReactNode;
  /** Segunda línea, en `text.muted`: qué hace, cuándo, para quién. */
  description?: ReactNode;
  /** Un icono o similar, delante. */
  startContent?: ReactNode;
  /** Algo detrás: un badge, una flecha. */
  endContent?: ReactNode;
  /** Atajo de teclado, escrito como se pulsa («⌘N»). Solo informativo. */
  shortcut?: string;
  /** `danger` borra o deshace algo: tiñe el texto, no el bloque (§7). */
  color?: 'default' | 'danger';
  disabled?: boolean;
  onSelect?: () => void;
  className?: string;
  /** Solo el icono, en una sección en fila: `children` es el nombre para el lector. */
  iconOnly?: boolean;
  /** Título en hasta dos líneas y todo alineado arriba: avisos, no acciones (5/10). */
  multiline?: boolean;
}

export function DropdownItem({
  itemKey,
  children,
  description,
  startContent,
  endContent,
  shortcut,
  color = 'default',
  disabled = false,
  onSelect,
  className,
  multiline = false,
}: DropdownItemProps) {
  const { onAction } = useContext(MenuContext);
  const single = useContext(SelectionContext);
  const handleSelect = () => {
    onSelect?.();
    if (itemKey !== undefined) onAction?.(itemKey);
  };
  const end =
    endContent ??
    (shortcut ? (
      <kbd className="type-caption text-text-muted border-border-muted rounded-control border px-1.5 font-sans">
        {shortcut}
      </kbd>
    ) : undefined);
  const shared = {
    icon: startContent,
    description,
    end,
    lines: multiline ? (2 as const) : (1 as const),
    tone: color === 'danger' ? ('danger' as const) : undefined,
    disabled,
    onSelect: handleSelect,
    className,
  };

  return single ? (
    <MenuItemRadio value={itemKey ?? ''} {...shared}>
      {children}
    </MenuItemRadio>
  ) : (
    <FxMenuItem {...shared}>{children}</FxMenuItem>
  );
}
