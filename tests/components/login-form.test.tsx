import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LoginForm } from "@/app/(auth)/login/login-form";
import { initialLoginState } from "@/modules/identity/action-types";

const { loginActionMock } = vi.hoisted(() => ({ loginActionMock: vi.fn() }));

vi.mock("@/modules/identity/actions", () => ({
  loginAction: loginActionMock,
  logoutAction: vi.fn(),
}));

describe("LoginForm", () => {
  beforeEach(() => {
    loginActionMock.mockReset();
  });

  it("envía correo, contraseña y la ruta next al iniciar sesión", async () => {
    loginActionMock.mockResolvedValueOnce({
      error: "Correo o contraseña incorrectos.",
      fieldErrors: {},
      email: "dueno@zonaparkcol.co",
    });
    const user = userEvent.setup();

    render(<LoginForm nextPath="/app/caja?turno=1" />);

    await user.type(screen.getByLabelText("Correo electrónico"), "dueno@zonaparkcol.co");
    await user.type(screen.getByLabelText("Contraseña"), "ZonaPark2026");
    await user.click(screen.getByRole("button", { name: "Entrar a mi parqueadero" }));

    expect(await screen.findByText("Correo o contraseña incorrectos.")).toBeInTheDocument();
    expect(screen.getByLabelText("Correo electrónico")).toHaveValue("dueno@zonaparkcol.co");
    // La contraseña se limpia tras un intento fallido; el correo se conserva.
    expect(screen.getByLabelText("Contraseña")).toHaveValue("");
    expect(loginActionMock).toHaveBeenCalledTimes(1);

    const [previousState, formData] = loginActionMock.mock.calls[0] as [unknown, FormData];
    expect(previousState).toEqual(initialLoginState);
    expect(formData.get("email")).toBe("dueno@zonaparkcol.co");
    expect(formData.get("password")).toBe("ZonaPark2026");
    expect(formData.get("next")).toBe("/app/caja?turno=1");
  });

  it("muestra los errores por campo y marca los inputs como inválidos", async () => {
    loginActionMock.mockResolvedValueOnce({
      error: "Revisa los datos ingresados.",
      fieldErrors: {
        email: "Ingresa un correo electrónico válido.",
        password: "La contraseña debe tener al menos 8 caracteres.",
      },
      email: "correo-invalido",
    });
    const user = userEvent.setup();

    render(<LoginForm nextPath={null} />);

    const emailInput = screen.getByLabelText("Correo electrónico");
    const passwordInput = screen.getByLabelText("Contraseña");

    await user.type(emailInput, "correo-invalido");
    await user.type(passwordInput, "123");
    await user.click(screen.getByRole("button", { name: "Entrar a mi parqueadero" }));

    expect(await screen.findByText("Revisa los datos ingresados.")).toBeInTheDocument();
    expect(screen.getByText("Ingresa un correo electrónico válido.")).toBeInTheDocument();
    expect(screen.getByText("La contraseña debe tener al menos 8 caracteres.")).toBeInTheDocument();
    expect(emailInput).toHaveAttribute("aria-invalid", "true");
    expect(emailInput).toHaveAttribute("aria-describedby", "email-error");
    expect(passwordInput).toHaveAttribute("aria-invalid", "true");
    expect(passwordInput).toHaveAttribute("aria-describedby", "password-error");
    expect(document.querySelector('input[name="next"]')).toBeNull();
  });

  it("bloquea el botón mientras la acción está pendiente", async () => {
    let resolveAction: ((value: typeof initialLoginState) => void) | undefined;
    loginActionMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveAction = resolve;
        }),
    );
    const user = userEvent.setup();

    render(<LoginForm nextPath={null} />);

    await user.type(screen.getByLabelText("Correo electrónico"), "dueno@zonaparkcol.co");
    await user.type(screen.getByLabelText("Contraseña"), "ZonaPark2026");
    await user.click(screen.getByRole("button", { name: "Entrar a mi parqueadero" }));

    const pendingButton = await screen.findByRole("button", { name: "Ingresando…" });
    expect(pendingButton).toBeDisabled();

    resolveAction?.(initialLoginState);

    expect(await screen.findByRole("button", { name: "Entrar a mi parqueadero" })).toBeEnabled();
  });
});
