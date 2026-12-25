export type ServiceState = "UP" | "DOWN";

export const checkService = async (probe: () => Promise<string>): Promise<ServiceState> => {
  try {
    return (await probe()) === "UP" ? "UP" : "DOWN";
  } catch {
    return "DOWN";
  }
};
