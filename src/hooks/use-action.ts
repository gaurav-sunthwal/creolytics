import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

type Message = string | { title: string; description?: string };

/** Runs a service call and reports the result as a toast. Queries refresh by themselves when data changes. */
export function useAction<Args extends unknown[], Result>(
  fn: (...args: Args) => Promise<Result>,
  success?: (result: Result, ...args: Args) => Message,
) {
  const { mutate, isPending, variables } = useMutation({
    mutationFn: (args: Args) => fn(...args),
    onSuccess: (result, args) => {
      const message = success?.(result, ...args);
      if (typeof message === "string") toast.success(message);
      else if (message) toast.success(message.title, { description: message.description });
    },
    onError: (error) => toast.error(error.message),
  });
  return {
    /** The last callback runs only if the call worked. */
    run: (args: Args, done?: (result: Result) => void) => mutate(args, { onSuccess: done }),
    busy: isPending,
    busyWith: isPending ? variables : undefined,
  };
}
