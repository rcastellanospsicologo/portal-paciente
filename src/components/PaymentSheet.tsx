import { useState } from "react";
import { Copy, Check, MessageCircle, Landmark, BadgeDollarSign } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { pago, whatsappWith } from "@/lib/clinic";
import { formatLongDateCO, formatInstantTimeCO } from "@/lib/schedule";

interface PaymentSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientName: string;
  sessionType: string;
  startsAt: string | Date;
}

export function PaymentSheet({
  open,
  onOpenChange,
  patientName,
  sessionType,
  startsAt,
}: PaymentSheetProps) {
  const date = typeof startsAt === "string" ? new Date(startsAt) : startsAt;
  const fecha = formatLongDateCO(date);
  const hora = formatInstantTimeCO(date);

  const message = `Hola Rubén, soy ${patientName}. Acabo de agendar mi cita (${sessionType}) para ${fecha} a las ${hora}. Te envío el comprobante de pago por transferencia para apartarla. 🙌`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-[2rem]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <BadgeDollarSign className="h-5 w-5 text-primary" />
            Apartar tu cita
          </DialogTitle>
          <DialogDescription>
            Realiza la transferencia y envía el comprobante por WhatsApp para
            confirmar tu reserva.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-2xl bg-secondary/50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Valor de la sesión
            </p>
            <p className="mt-0.5 font-display text-2xl font-semibold text-foreground">
              {pago.valorSesion}
            </p>
          </div>

          <div className="space-y-1 rounded-2xl border border-border bg-card p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
              <Landmark className="h-4 w-4 text-primary" />
              Datos para transferencia
            </p>
            <CopyRow label="Banco" value={pago.banco} />
            <CopyRow label="Tipo de cuenta" value={pago.tipoCuenta} />
            <CopyRow label="N.º de cuenta" value={pago.numeroCuenta} />
            <CopyRow label="Titular" value={pago.titular} />
            <CopyRow label="Documento" value={pago.documento} />
          </div>

          <a
            href={whatsappWith(message)}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-card transition active:scale-[0.98]"
          >
            <MessageCircle className="h-4 w-4" />
            Enviar comprobante por WhatsApp
          </a>
          <p className="text-center text-xs text-muted-foreground">
            Rubén confirmará tu pago y tu cita quedará apartada.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard?.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="flex w-full items-center justify-between gap-3 rounded-xl py-1.5 text-left transition hover:bg-muted/60"
    >
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
        {value}
        {copied ? (
          <Check className="h-3.5 w-3.5 text-primary" />
        ) : (
          <Copy className="h-3.5 w-3.5 text-muted-foreground" />
        )}
      </span>
    </button>
  );
}