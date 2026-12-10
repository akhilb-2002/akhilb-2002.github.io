import { ArrowUpRight } from "lucide-react";
import { Portfolio } from "@/data/portfolio";
import { PortfolioMedia } from "@/components/portfolio-media";

export function PortfolioEntry({
  portfolio,
  onOpen,
}: {
  portfolio: Portfolio;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onOpen}
      className="group/card w-full text-left flex flex-col sm:flex-row gap-5 p-4 bg-transparent rounded-xl border border-zinc-300 hover:border-zinc-400 hover:shadow-md hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 transition-all duration-300"
    >
      {portfolio.imageUrl && (
        <div className="sm:w-1/4 min-w-[140px] shrink-0 overflow-hidden rounded-lg">
          <PortfolioMedia
            src={portfolio.imageUrl}
            poster={portfolio.imagePoster}
            alt={portfolio.title}
            width={160}
            height={200}
            className="w-full h-auto rounded-lg group-hover/card:scale-[1.03] transition-transform duration-500"
          />
        </div>
      )}
      <div className="flex flex-col flex-1 min-w-0">
        <h3 className="font-serif text-md mb-4">{portfolio.title}</h3>

        <span className="mt-auto inline-flex items-center gap-1 text-xs tracking-wider uppercase text-zinc-400 group-hover/card:text-zinc-900 transition-colors duration-300">
          View project
          <ArrowUpRight
            size={12}
            className="group-hover/card:translate-x-0.5 group-hover/card:-translate-y-0.5 transition-transform duration-300"
          />
        </span>
      </div>
    </button>
  );
}
