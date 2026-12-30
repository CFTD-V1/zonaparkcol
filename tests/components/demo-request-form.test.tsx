import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DemoRequestForm } from "@/components/marketing/demo-request-form";

const { submitDemoRequestMock } = vi.hoisted(() => ({ submitDemoRequestMock: vi.fn() }));

vi.mock("@/modules/leads/actions", () => ({
  submitDemoRequest: submitDemoRequestMock,
}));

async function fillRequiredFields(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Tu nombre"), "Marcela Ramírez");
  await user.type(screen.getByLabelText("WhatsApp"), "310 123 4567");
  await user.type(screen.getByLabelText("Nombre del parqueadero"), "Parqueadero El Centro");
  await user.selectOptions(screen.getByLabelText("Ciudad"), "Pitalito");
  const sedesInput = screen.getByLabelText("¿Cuántas sedes tienes?");
  await user.clear(sedesInput);
  await user.type(sedesInput, "3");
}

describe("DemoRequestForm", () => {
  beforeEach(() => {
    submitDemoRequestMock.mockReset();
  });

  it("envía todos los campos de la solicitud y muestra el estado de éxito", async () => {
    submitDemoRequestMock.mockResolvedValueOnce({
      status: "success",
      message: "¡Recibimos tu solicitud!",
      fieldErrors: {},
    });
    const user = userEvent.setup();

    render(<DemoRequestForm />);
    await fillRequiredFields(user);
    await user.type(
      screen.getByLabelText(/¿Algo que debamos saber\?/),
      "Manejo mensualidades y motos.",
    );
    await user.click(screen.getByRole("button", { name: "Solicitar demo gratis" }));

    const status = await screen.findByRole("status");
    expect(within(status).getByText("Solicitud recibida")).toBeInTheDocument();
    expect(within(status).getByText("¡Recibimos tu solicitud!")).toBeInTheDocument();

    expect(submitDemoRequestMock).toHaveBeenCalledTimes(1);
    const [, formData] = submitDemoRequestMock.mock.calls[0] as [unknown, FormData];
    expect(formData.get("name")).toBe("Marcela Ramírez");
    expect(formData.get("whatsapp")).toBe("310 123 4567");
    expect(formData.get("parkingName")).toBe("Parqueadero El Centro");
    expect(formData.get("city")).toBe("Pitalito");
    expect(formData.get("sedeCount")).toBe("3");
    expect(formData.get("message")).toBe("Manejo mensualidades y motos.");
    expect(formData.get("website")).toBe("");
  });

  it("muestra el error general y los errores por campo sin perder lo escrito", async () => {
    submitDemoRequestMock.mockResolvedValueOnce({
      status: "error",
      message: "Revisa los datos marcados.",
      fieldErrors: {
        whatsapp: "Escribe un celular colombiano de 10 dígitos (ej. 310 123 4567).",
        sedeCount: "Indica entre 1 y 500 sedes.",
      },
      values: {
        name: "Marcela Ramírez",
        whatsapp: "310 123 4567",
        parkingName: "Parqueadero El Centro",
        city: "Pitalito",
        sedeCount: "3",
        message: "",
      },
    });
    const user = userEvent.setup();

    render(<DemoRequestForm />);
    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: "Solicitar demo gratis" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Revisa los datos marcados.");
    expect(
      screen.getByText("Escribe un celular colombiano de 10 dígitos (ej. 310 123 4567)."),
    ).toBeInTheDocument();
    expect(screen.getByText("Indica entre 1 y 500 sedes.")).toBeInTheDocument();
    expect(screen.getByLabelText("WhatsApp")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("¿Cuántas sedes tienes?")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Tu nombre")).toHaveValue("Marcela Ramírez");
    expect(screen.getByLabelText("WhatsApp")).toHaveValue("310 123 4567");
    expect(screen.getByLabelText("Ciudad")).toHaveValue("Pitalito");
    expect(screen.getByLabelText("¿Cuántas sedes tienes?")).toHaveValue(3);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("mantiene el formulario deshabilitado mientras se envía", async () => {
    let resolveAction:
      | ((value: {
          status: "success";
          message: string;
          fieldErrors: Record<string, never>;
        }) => void)
      | undefined;
    submitDemoRequestMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveAction = resolve;
        }),
    );
    const user = userEvent.setup();

    render(<DemoRequestForm />);
    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: "Solicitar demo gratis" }));

    const pendingButton = await screen.findByRole("button", { name: "Enviando…" });
    expect(pendingButton).toBeDisabled();

    resolveAction?.({
      status: "success",
      message: "¡Recibimos tu solicitud!",
      fieldErrors: {},
    });

    expect(await screen.findByRole("status")).toBeInTheDocument();
  });
});
