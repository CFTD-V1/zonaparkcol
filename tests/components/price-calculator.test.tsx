import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { PriceCalculator } from "@/components/marketing/price-calculator";

describe("PriceCalculator", () => {
  it("muestra el precio de una sede y deshabilita quitar al llegar al mínimo", () => {
    render(<PriceCalculator />);

    expect(screen.getByText("1", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText(/\$79\.999/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quitar una sede" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Agregar una sede" })).toBeEnabled();
  });

  it("multiplica el precio por sede al agregar sedes", async () => {
    const user = userEvent.setup();
    render(<PriceCalculator />);

    await user.click(screen.getByRole("button", { name: "Agregar una sede" }));

    expect(screen.getByText("2", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText(/\$159\.998/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quitar una sede" })).toBeEnabled();
  });

  it("limita la cotización a 20 sedes y calcula el total máximo", async () => {
    const user = userEvent.setup();
    render(<PriceCalculator />);

    const addButton = screen.getByRole("button", { name: "Agregar una sede" });
    for (let index = 0; index < 19; index += 1) {
      await user.click(addButton);
    }

    expect(screen.getByText("20", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText(/\$1\.599\.980/)).toBeInTheDocument();
    expect(addButton).toBeDisabled();
  });

  it("vuelve al mínimo después de quitar sedes y no baja de una", async () => {
    const user = userEvent.setup();
    render(<PriceCalculator />);

    const addButton = screen.getByRole("button", { name: "Agregar una sede" });
    const removeButton = screen.getByRole("button", { name: "Quitar una sede" });

    await user.click(addButton);
    await user.click(addButton);
    expect(screen.getByText("3", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText(/\$239\.997/)).toBeInTheDocument();

    await user.click(removeButton);
    await user.click(removeButton);
    expect(screen.getByText("1", { selector: "span" })).toBeInTheDocument();
    expect(removeButton).toBeDisabled();
  });
});
