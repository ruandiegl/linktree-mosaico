import {
  Link2,
  Mail,
  Kanban,
  HardDrive,
  MessagesSquare,
  HeartHandshake,
  BookOpen,
  Github,
  Figma,
  Globe,
  CalendarDays,
  LifeBuoy,
  GraduationCap,
  Instagram,
  Youtube,
  Linkedin,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { brandGlyphs } from "@/components/brand-icons";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldLabel,
  FieldError,
  FieldDescription,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/components/ui/select";

const glyphs: Record<string, LucideIcon> = {
  Link2,
  Mail,
  Kanban,
  HardDrive,
  MessagesSquare,
  HeartHandshake,
  BookOpen,
  Github,
  Figma,
  Globe,
  CalendarDays,
  LifeBuoy,
  GraduationCap,
  Instagram,
  Youtube,
  Linkedin,
};
export const linkIcon = (name: string): LucideIcon =>
  glyphs[name] || brandGlyphs[name] || Globe;
export const iconOptions = Object.keys(glyphs).map((value) => ({
  value,
  label: (
    {
      Link2: "Link",
      Mail: "Email",
      Kanban: "Projetos",
      HardDrive: "Arquivos",
      MessagesSquare: "Conversas",
      HeartHandshake: "Pessoas",
      BookOpen: "Documentos",
      Github: "GitHub",
      Figma: "Design",
      Globe: "Site",
      CalendarDays: "Calendário",
      LifeBuoy: "Suporte",
      GraduationCap: "Aprendizado",
      Instagram: "Instagram",
      Youtube: "YouTube",
      Linkedin: "LinkedIn",
    } as Record<string, string>
  )[value],
}));
export function Brand({
  compact = false,
  name = "Mosaico",
  logo,
}: {
  compact?: boolean;
  name?: string;
  logo?: string | null;
}) {
  return (
    <div className="brand">
      <img
        src={logo ? `/api/v1/assets/${logo}` : "/favicon.svg"}
        alt=""
        width="36"
        height="36"
      />
      <span title={name}>
        {name}
        <span className="brand-caption">
          {compact ? "Links" : "Seu espaço de trabalho"}
        </span>
      </span>
    </div>
  );
}
export function Busy({ children = "Carregando" }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LoaderCircle data-icon="inline-start" className="animate-spin" />
      {children}
    </span>
  );
}
export function Loading() {
  return (
    <div
      className="flex flex-col gap-5"
      aria-label="Carregando conteúdo"
      role="status"
    >
      <Skeleton className="h-9 w-60" />
      <Skeleton className="h-5 w-80 max-w-full" />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {[0, 1, 2].map((id) => (
          <Skeleton key={id} className="h-44" />
        ))}
      </div>
    </div>
  );
}
export function Failure({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>Não foi possível concluir</AlertTitle>
      <AlertDescription>
        {error instanceof Error
          ? error.message
          : "Tente novamente em instantes."}
        {retry && (
          <Button variant="outline" onClick={retry}>
            Tentar novamente
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
export function Blank({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Link2 />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}
export function TextField({
  label,
  field,
  error,
  description,
  ...props
}: React.ComponentProps<typeof Input> & {
  label: string;
  field: string;
  error?: string[];
  description?: string;
}) {
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={field}>{label}</FieldLabel>
      <Input id={field} name={field} aria-invalid={!!error} {...props} />
      {description && <FieldDescription>{description}</FieldDescription>}
      {error && <FieldError>{error.join(" ")}</FieldError>}
    </Field>
  );
}
export function Choice({
  label,
  value,
  options,
  onChange,
  field = label,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  field?: string;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={field}>{label}</FieldLabel>
      <Select name={field} value={value} onValueChange={onChange}>
        <SelectTrigger id={field} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
}
export const roleName: Record<string, string> = {
  OWNER: "Proprietário",
  ADMIN: "Administrador",
  EDITOR: "Editor",
  MEMBER: "Colaborador",
};
