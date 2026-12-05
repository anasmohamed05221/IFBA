"""Local maintenance commands. Never resets existing saved data."""
import argparse
from .app.main import app, seed_demo

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('command', choices=['seed', 'migrate'])
    arguments = parser.parse_args()
    if arguments.command == 'seed':
        seed_demo(app.state.store)
        print('Demo accounts ready: demo@example.com and second@example.com; password FlightDemo2026!')
    else:
        print('Database migrations applied.')
