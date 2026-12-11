import { Link } from "react-router";

const ReelCard = ({
  food,
  className = "",
  to = `/seller/reel/${food._id}`,
}) => {
  return (
    <Link
      to={to}
      aria-label={`Open ${food.name} reel`}
      className={`relative block aspect-[9/16] w-full overflow-hidden bg-black ${className}`}
    >
      <video
        src={food.video}
        muted
        playsInline
        preload="metadata"
        className="absolute inset-0 h-full w-full object-cover"
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-3 pt-12 text-white">
        <h3 className="truncate text-sm font-semibold">{food.name}</h3>
        <p className="mt-1 text-xs">₹{food.price}</p>
      </div>
    </Link>
  );
};

export default ReelCard;
