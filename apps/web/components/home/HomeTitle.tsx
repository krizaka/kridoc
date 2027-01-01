/** A section's title of the home, in the weight and size of its h1's family. */
export const HomeTitle = ({ children }: Readonly<{ children: string }>) => (
  <span className="block w-max max-w-[calc(100vw-3rem)] text-[clamp(1.875rem,4.2vw,3.125rem)] leading-[1.1] font-extrabold tracking-tight">
    {children}
  </span>
);
