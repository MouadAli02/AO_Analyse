
from dotenv import load_dotenv
load_dotenv()
import argparse
from agent.src.orchestrator.ao_agent import AOAgent


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["watch"], default="watch")
    parser.add_argument("--interval", type=int, default=30)

    args = parser.parse_args()

    agent = AOAgent()
    agent.watch(interval=args.interval)


if __name__ == "__main__":
    main()
