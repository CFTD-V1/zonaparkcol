export type DemoRequestField =
  "name" | "parkingName" | "city" | "whatsapp" | "sedeCount" | "message";

/** Valores crudos del formulario para repoblar los campos si la solicitud falla. */
export type DemoRequestValues = Record<DemoRequestField, string>;

export type DemoRequestState = {
  status: "idle" | "success" | "error";
  message: string | null;
  fieldErrors: Partial<Record<DemoRequestField, string>>;
  values?: DemoRequestValues;
};

export const initialDemoRequestState: DemoRequestState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};
