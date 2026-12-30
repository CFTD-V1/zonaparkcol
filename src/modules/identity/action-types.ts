export type LoginFieldErrors = Partial<Record<"email" | "password", string>>;

export type LoginState = {
  error: string | null;
  fieldErrors: LoginFieldErrors;
  /** Correo crudo para repoblar el campo si el ingreso falla. */
  email?: string;
};

export const initialLoginState: LoginState = {
  error: null,
  fieldErrors: {},
};
