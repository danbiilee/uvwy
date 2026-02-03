import type { AppState } from '../dsl/types';
import { DEFAULT_STATE } from '../dsl/types';

type Listener = (state: AppState, prevState: AppState) => void;

class Store {
  private state: AppState = { ...DEFAULT_STATE };
  private listeners: Set<Listener> = new Set();

  getState(): AppState {
    return this.state;
  }

  setState(newState: Partial<AppState>): void {
    const prevState = this.state;
    this.state = { ...this.state, ...newState };
    this.notify(prevState);
  }

  replaceState(newState: AppState): void {
    const prevState = this.state;
    this.state = newState;
    this.notify(prevState);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(prevState: AppState): void {
    for (const listener of this.listeners) {
      listener(this.state, prevState);
    }
  }
}

export const store = new Store();
