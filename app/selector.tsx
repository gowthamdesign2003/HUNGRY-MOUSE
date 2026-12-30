import { Star, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";
import { stages } from "../game/stages";
export default function Selector({
  scores,
  back,
  choose,
}: {
  scores: number[];
  back: () => void;
  choose: (i: number) => void;
}) {
  return (
    <section className="stage-screen">
      <motion.div
        className="stage-board"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <header>
          <button className="orb" aria-label="Back to menu" onClick={back}>
            <ArrowLeft />
          </button>
          <h2>Select stage</h2>
          <div className="total">
            <Star fill="#ffce42" color="#ffce42" />
            {scores.reduce((a, b) => a + b, 0)}/30
          </div>
        </header>
        <div className="stage-grid">
          {stages.map((level, i) => {
            return (
              <button
                key={level.name}
                className="stage-card"
                onClick={() => choose(i)}
                aria-label={`Stage ${i + 1} ${level.name}`}
              >
                <span className="stage-no">{i + 1}</span>
                <img
                  alt=""
                  src={`/places/${i + 1}.jpg`}
                  width="512"
                  height="336"
                />
                <span>{level.name}</span>
                <small>
                  {i === 0 ? "Tutorial" : level.food.length + " wedges"}
                </small>
                <span className="flex gap-1">
                  {[1, 2, 3].map((n) => (
                    <Star
                      key={n}
                      size={17}
                      color={scores[i] >= n ? "#ffce42" : "#839ac5"}
                      fill={scores[i] >= n ? "#ffce42" : "#162245"}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        <p>
          New here? Start with First Steps to practice moving and collecting
          cheese.
        </p>
      </motion.div>
    </section>
  );
}
