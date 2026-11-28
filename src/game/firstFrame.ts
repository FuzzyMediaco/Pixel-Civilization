// A renderer can leave its first island frame on screen while the opening reveals it.
export class IslandFirstFrame extends Event {
  reveal?: Promise<void>;

  constructor() {
    super("pixelciv:first-frame");
  }
}
