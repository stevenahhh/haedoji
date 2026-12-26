<!-- Shows only after a second, so a quick answer never flashes a sign of waiting. -->
<span class="spinner" aria-hidden="true"></span>

<style>
  .spinner {
    flex: none;
    display: inline-block;
    width: 1.1em;
    height: 1.1em;
    border: 0.16em solid var(--fill-pressed);
    border-top-color: var(--text-2);
    border-radius: 50%;
    opacity: 0;
    animation:
      turn 900ms linear 1s infinite,
      show 200ms ease-out 1s forwards;
  }

  @keyframes turn {
    to {
      rotate: 1turn;
    }
  }

  @keyframes show {
    to {
      opacity: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .spinner {
      animation:
        breathe 1.6s ease-in-out 1s infinite alternate,
        show 200ms ease-out 1s forwards;
    }
  }

  @keyframes breathe {
    to {
      border-color: var(--text-2);
    }
  }
</style>
