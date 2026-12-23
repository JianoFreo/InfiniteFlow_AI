import { siGithub } from "simple-icons";

const GithubIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
    <path d={siGithub.path} />
  </svg>
);

export default GithubIcon;
