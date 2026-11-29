// happy-dom reports en-US; the app's default is Italian, which the existing copy assertions rely on.
Object.defineProperty(navigator, 'languages', { value: ['it-IT'], configurable: true })
Object.defineProperty(navigator, 'language', { value: 'it-IT', configurable: true })
