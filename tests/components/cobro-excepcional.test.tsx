import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CobroExcepcional, type CobroExcepcionalProps } from "@/components/caja/cobro-excepcional";

function renderCobro(props: Partial<CobroExcepcionalProps> = {}) {
  const handlers = {
    onActivar: vi.fn(),
    onCancelar: vi.fn(),
    onMontoChange: vi.fn(),
    onMotivoChange: vi.fn(),
  };

  render(
    <CobroExcepcional
      permitido
      activo={false}
      totalCalculadoCop={12_000}
      monto=""
      motivo=""
      errorMonto={null}
      errorMotivo={null}
      {...handlers}
      {...props}
    />,
  );

  return handlers;
}

describe("CobroExcepcional", () => {
  it("a un cajero no le ofrece cobrar un valor distinto y le indica a quién pedirlo", () => {
    renderCobro({ permitido: false, activo: true });

    expect(
      screen.queryByRole("button", { name: "Cobrar un valor distinto" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Valor a cobrar (COP)")).not.toBeInTheDocument();
    expect(screen.getByText(/Pide a un administrador o al dueño/)).toBeInTheDocument();
  });

  it("cerrado, solo ofrece activar el valor distinto", async () => {
    const user = userEvent.setup();
    const { onActivar } = renderCobro();

    expect(screen.queryByLabelText("Valor a cobrar (COP)")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cobrar un valor distinto" }));

    expect(onActivar).toHaveBeenCalledOnce();
  });

  it("abierto, muestra el valor calculado y campos etiquetados", () => {
    renderCobro({ activo: true, monto: "12000" });

    expect(screen.getByRole("group", { name: "Cobro con valor distinto" })).toBeInTheDocument();
    expect(screen.getByText(/El valor calculado es \$12\.000/)).toBeInTheDocument();
    expect(screen.getByLabelText("Valor a cobrar (COP)")).toHaveValue("12000");
    expect(screen.getByLabelText("Motivo")).toHaveAccessibleDescription(
      "Obligatorio. Mínimo 3 caracteres.",
    );
  });

  it("propaga lo que escribe el cajero y permite volver al valor calculado", async () => {
    const user = userEvent.setup();
    const { onMontoChange, onMotivoChange, onCancelar } = renderCobro({ activo: true });

    await user.type(screen.getByLabelText("Valor a cobrar (COP)"), "5");
    await user.type(screen.getByLabelText("Motivo"), "x");
    await user.click(screen.getByRole("button", { name: "Usar el valor calculado" }));

    expect(onMontoChange).toHaveBeenCalledWith("5");
    expect(onMotivoChange).toHaveBeenCalledWith("x");
    expect(onCancelar).toHaveBeenCalledOnce();
  });

  it("anuncia los errores y marca los campos inválidos", () => {
    renderCobro({
      activo: true,
      errorMonto: "Escribe un monto en pesos colombianos.",
      errorMotivo: "Explica por qué cobras un valor distinto (mínimo 3 caracteres).",
    });

    const alertas = screen.getAllByRole("alert");
    expect(alertas).toHaveLength(2);
    expect(screen.getByLabelText("Valor a cobrar (COP)")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Motivo")).toHaveAccessibleDescription(
      "Explica por qué cobras un valor distinto (mínimo 3 caracteres).",
    );
  });

  it("deshabilita los campos mientras se registra el cobro", () => {
    renderCobro({ activo: true, disabled: true });

    expect(screen.getByLabelText("Valor a cobrar (COP)")).toBeDisabled();
    expect(screen.getByLabelText("Motivo")).toBeDisabled();
  });
});
