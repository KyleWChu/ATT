# Audio Postcards

## Overview

Audio Postcards transform the playback experience by adding visual and contextual elements that reflect the vibe, location, and mood of when the message was recorded. The sender can customize the "postcard" appearance, making each message feel like a mini moment-in-time delivery.

---

## Core Concept

When you send a voice message, it arrives as a "postcard" with:
- Your voice (the core content)
- Visual theme/background that matches the vibe
- Contextual metadata (weather, time of day, location name)
- Optional customization by sender

The recipient experiences the message in a richer, more immersive way—they don't just hear you, they feel where and when you were.

---

## Postcard Elements

### Automatic Context (Opt-in)

Captured automatically when recording (with permission):

| Element | Example | Visual Treatment |
|---------|---------|------------------|
| **Weather** | Sunny, Rainy, Cloudy | Icon + affects background |
| **Time of Day** | Morning, Afternoon, Evening, Night | Background gradient/colors |
| **Location Name** | "Brooklyn, NY" or "Home" | Text label |
| **Temperature** | 72°F | Small indicator |

### Sender Customization

Let sender personalize the vibe:

| Element | Options | Purpose |
|---------|---------|---------|
| **Background Theme** | Cozy, Energetic, Calm, Playful, etc. | Set the mood |
| **Color Palette** | Warm, Cool, Earth, Pastel, Bold | Visual tone |
| **Decorative Elements** | Stars, clouds, plants, geometric | Personality |
| **Message Label** | "Morning thoughts", "Quick update" | Context |

---

## User Experience

### Sending a Postcard

1. Record voice message as normal
2. Before sending, see "Postcard Preview"
3. Auto-populated context shown (weather, time, location)
4. Tap to customize:
   - Change background theme
   - Adjust colors
   - Add/remove context elements
   - Add a label
5. Send

**Quick send**: Users can skip customization entirely—defaults are applied automatically based on context.

### Receiving a Postcard

1. Message appears in inbox with postcard thumbnail
2. Tap to open full postcard view:
   - Background fills screen
   - Context elements displayed elegantly
   - Play button centered
3. Audio plays with visual ambience
4. Optional: animations sync with audio (subtle waveform, floating elements)

### Playback Screen Variations

The playback screen adapts to the postcard:

**Morning Message**
- Soft gradient: pale yellow to light blue
- Sun icon
- "Good morning" warmth

**Rainy Evening**
- Dark blue/gray gradient
- Rain animation (subtle)
- Cozy, reflective vibe

**Energetic Afternoon**
- Bright, saturated colors
- Dynamic shapes
- Upbeat feel

---

## Visual Themes

### Base Themes (System)

| Theme | Background | Mood | When to Use |
|-------|------------|------|-------------|
| **Dawn** | Soft pink/orange gradient | Peaceful, hopeful | Early morning |
| **Daylight** | Bright, airy blue/white | Clear, energetic | Midday |
| **Golden Hour** | Warm amber/orange | Nostalgic, warm | Late afternoon |
| **Twilight** | Purple/deep blue | Reflective, calm | Evening |
| **Night** | Dark blue/black with stars | Intimate, quiet | Nighttime |
| **Cozy** | Warm browns, soft textures | Comfortable, homey | Indoor/rainy |
| **Energetic** | Bright, contrasting colors | Excited, fun | Good news |
| **Minimal** | Clean white/gray | Neutral, professional | Default |

### Custom Themes (User-Created?)

Future: Let users create and share custom themes.

---

## Data Model

```typescript
interface IVoiceMessage {
  // ... existing fields

  postcard?: {
    // Automatic context
    context?: {
      weather?: 'sunny' | 'cloudy' | 'rainy' | 'snowy' | 'clear';
      temperature?: number;
      temperatureUnit?: 'F' | 'C';
      timeOfDay?: 'morning' | 'afternoon' | 'evening' | 'night';
      locationName?: string;        // "Brooklyn, NY" - not coordinates
      capturedAt?: Date;
    };

    // Sender customization
    theme?: PostcardTheme;
    colorPalette?: string;          // 'warm' | 'cool' | 'earth' | etc.
    label?: string;                 // "Morning thoughts"
    decorations?: string[];         // ['stars', 'clouds']

    // Display preferences
    showWeather?: boolean;
    showLocation?: boolean;
    showTime?: boolean;
  };
}

type PostcardTheme =
  | 'dawn'
  | 'daylight'
  | 'golden_hour'
  | 'twilight'
  | 'night'
  | 'cozy'
  | 'energetic'
  | 'minimal'
  | 'auto';                         // System picks based on context
```

---

## Technical Implementation

### Context Capture

```typescript
// On recording start/end
const captureContext = async (): Promise<PostcardContext> => {
  const [weather, location] = await Promise.all([
    getWeather(),                   // Weather API
    getLocationName(),              // Reverse geocoding
  ]);

  return {
    weather: weather.condition,
    temperature: weather.temp,
    temperatureUnit: 'F',
    timeOfDay: getTimeOfDay(new Date()),
    locationName: location.city,    // Just city/neighborhood, not address
    capturedAt: new Date(),
  };
};

const getTimeOfDay = (date: Date): string => {
  const hour = date.getHours();
  if (hour < 6) return 'night';
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  if (hour < 21) return 'evening';
  return 'night';
};
```

### Theme Rendering

```typescript
// PlaybackScreen.tsx
const PostcardPlayback: React.FC<{ message: IVoiceMessage }> = ({ message }) => {
  const { postcard } = message;
  const theme = getThemeConfig(postcard?.theme || 'auto', postcard?.context);

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundColor }]}>
      <LinearGradient colors={theme.gradientColors} style={styles.gradient}>

        {/* Context badges */}
        <View style={styles.contextRow}>
          {postcard?.showWeather && (
            <WeatherBadge weather={postcard.context?.weather} />
          )}
          {postcard?.showLocation && (
            <LocationBadge location={postcard.context?.locationName} />
          )}
        </View>

        {/* Decorations */}
        {postcard?.decorations?.map(deco => (
          <DecorationElement key={deco} type={deco} />
        ))}

        {/* Play button and waveform */}
        <PlayButton audioUrl={message.audioUrl} />

        {/* Label */}
        {postcard?.label && (
          <Text style={styles.label}>{postcard.label}</Text>
        )}

      </LinearGradient>
    </View>
  );
};
```

### Auto-Theme Selection

```typescript
const getAutoTheme = (context?: PostcardContext): PostcardTheme => {
  if (!context) return 'minimal';

  const { timeOfDay, weather } = context;

  // Weather overrides
  if (weather === 'rainy' || weather === 'snowy') return 'cozy';

  // Time-based
  switch (timeOfDay) {
    case 'morning': return 'dawn';
    case 'afternoon': return 'daylight';
    case 'evening': return 'golden_hour';
    case 'night': return 'twilight';
    default: return 'minimal';
  }
};
```

---

## Privacy Considerations

Location and context data requires careful handling:

### Permissions

- Request location permission for location name feature
- Weather can use IP-based location (less precise, no permission needed)
- All context features are opt-in

### Data Storage

- Store location as city/area name, not coordinates
- Never store precise address
- Context is optional—message works without it

### User Controls

- Global toggle: "Include context in postcards"
- Per-message toggle: Remove location before sending
- Clear location option: "Don't share where I am"

---

## Architectural Considerations

### External API Dependencies

#### Weather API Options

| Provider | Free Tier | Rate Limit | Pros | Cons |
|----------|-----------|------------|------|------|
| **OpenWeatherMap** | 1,000 calls/day | 60/min | Simple, reliable | Limited free tier |
| **WeatherAPI** | 1M calls/month | 100/min | Generous free tier | Less accurate |
| **Apple WeatherKit** | 500k calls/month | — | Native iOS integration | iOS only |
| **Open-Meteo** | Unlimited | Fair use | Free, no key needed | Less features |

**Recommendation**: Open-Meteo for MVP (no API key management), migrate to OpenWeatherMap for production reliability.

#### Geocoding API Options

| Provider | Free Tier | Pros | Cons |
|----------|-----------|------|------|
| **Apple MapKit** | 25k/day | Native iOS, accurate | iOS only |
| **Google Geocoding** | $200 credit/month | Very accurate | Expensive at scale |
| **Mapbox** | 100k/month | Good free tier | Requires account |
| **Nominatim (OSM)** | Unlimited | Free, open source | Rate limited, less accurate |

**Recommendation**: Platform-native first (Apple/Google), fall back to Nominatim.

### API Cost Management

At scale, weather and geocoding APIs can become expensive.

#### Caching Strategy

```typescript
// Cache weather by location grid (not exact coordinates)
const getWeatherCached = async (lat: number, lon: number): Promise<Weather> => {
  // Round to ~1km grid
  const gridLat = Math.round(lat * 10) / 10;
  const gridLon = Math.round(lon * 10) / 10;
  const cacheKey = `weather:${gridLat}:${gridLon}`;

  // Check cache (valid for 30 minutes)
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  // Fetch fresh
  const weather = await weatherApi.get(gridLat, gridLon);
  await redis.set(cacheKey, JSON.stringify(weather), 'EX', 1800);

  return weather;
};

// Cache reverse geocoding more aggressively (cities don't move)
const getLocationNameCached = async (lat: number, lon: number): Promise<string> => {
  // Round to ~100m grid for city-level caching
  const gridLat = Math.round(lat * 100) / 100;
  const gridLon = Math.round(lon * 100) / 100;
  const cacheKey = `location:${gridLat}:${gridLon}`;

  // Check cache (valid for 30 days)
  const cached = await redis.get(cacheKey);
  if (cached) return cached;

  const location = await geocodingApi.reverse(gridLat, gridLon);
  await redis.set(cacheKey, location.city, 'EX', 2592000);

  return location.city;
};
```

#### Request Batching

If multiple users are recording in the same area:

```typescript
// Deduplicate concurrent requests for same location
const pendingRequests = new Map<string, Promise<Weather>>();

const getWeatherDeduplicated = async (lat: number, lon: number): Promise<Weather> => {
  const key = `${Math.round(lat * 10)}:${Math.round(lon * 10)}`;

  if (pendingRequests.has(key)) {
    return pendingRequests.get(key)!;
  }

  const promise = fetchWeather(lat, lon);
  pendingRequests.set(key, promise);

  try {
    return await promise;
  } finally {
    pendingRequests.delete(key);
  }
};
```

#### Fallback on Rate Limit

```typescript
const captureContext = async (): Promise<PostcardContext> => {
  const context: PostcardContext = {
    timeOfDay: getTimeOfDay(new Date()),
    capturedAt: new Date(),
  };

  // Best effort - don't fail message send if APIs are unavailable
  try {
    context.weather = await getWeatherCached(lat, lon);
  } catch (error) {
    console.warn('Weather API unavailable:', error);
    // Continue without weather
  }

  try {
    context.locationName = await getLocationNameCached(lat, lon);
  } catch (error) {
    console.warn('Geocoding API unavailable:', error);
    // Continue without location
  }

  return context;
};
```

### Offline-First Context Capture

Context should be captured immediately, even without network.

```typescript
const captureContextOfflineFirst = async (): Promise<PostcardContext> => {
  // These work offline
  const context: PostcardContext = {
    timeOfDay: getTimeOfDay(new Date()),
    capturedAt: new Date(),
  };

  // Get location coordinates (works offline with GPS)
  const coords = await getLocation();

  // Try network APIs
  if (await isOnline()) {
    context.weather = await getWeatherCached(coords.lat, coords.lon);
    context.locationName = await getLocationNameCached(coords.lat, coords.lon);
  } else {
    // Queue for later enrichment
    context._needsEnrichment = true;
    context._coordinates = coords;
  }

  return context;
};

// On message upload, enrich if needed
const uploadMessage = async (message: VoiceMessage) => {
  if (message.postcard?.context?._needsEnrichment) {
    const coords = message.postcard.context._coordinates;
    message.postcard.context.weather = await getWeather(coords);
    message.postcard.context.locationName = await getLocationName(coords);
    delete message.postcard.context._needsEnrichment;
    delete message.postcard.context._coordinates;
  }

  await api.uploadMessage(message);
};
```

### Theme Asset Management

#### Asset Bundle Structure

```
/assets/themes/
  /dawn/
    gradient.json       # Color values
    decorations.json    # Animation configs
    sounds/             # Optional ambient audio
  /twilight/
    ...
  /cozy/
    ...
```

#### Asset Loading Strategy

**Option A: Bundle All Themes**
- Include all theme assets in app bundle
- Instant loading, works offline
- Increases app size (~2-5MB for all themes)

**Option B: On-Demand Download**
- Download themes when first selected
- Smaller initial app size
- Requires network, caching management

**Option C: Hybrid (Recommended)**
- Bundle core themes (5-6 most popular)
- Download seasonal/special themes on-demand
- Best balance of size and functionality

```typescript
const getThemeAssets = async (theme: PostcardTheme): Promise<ThemeAssets> => {
  // Check if bundled
  if (BUNDLED_THEMES.includes(theme)) {
    return require(`./themes/${theme}/assets.json`);
  }

  // Check cache
  const cached = await themeCache.get(theme);
  if (cached) return cached;

  // Download
  const assets = await api.downloadThemeAssets(theme);
  await themeCache.set(theme, assets);
  return assets;
};
```

### Theme Evolution & Backward Compatibility

As you add/update themes, existing messages need to keep working.

#### Versioning Strategy

```typescript
interface IPostcard {
  theme: PostcardTheme;
  themeVersion?: string;  // e.g., "1.2"
}

// Theme renderer handles version differences
const renderTheme = (theme: PostcardTheme, version?: string) => {
  const assets = getThemeAssets(theme);

  // Apply version-specific rendering if needed
  if (version && version < CURRENT_THEME_VERSION) {
    return renderLegacyTheme(theme, version, assets);
  }

  return renderCurrentTheme(theme, assets);
};
```

#### Deprecation Path

1. Mark old theme as deprecated (still renders)
2. Remove from selection UI
3. After 6 months, map to successor theme
4. Remove old assets from bundle

### Playback Screen Architecture

#### Component Hierarchy

```typescript
const PostcardPlayback = ({ message }) => {
  return (
    <ThemeProvider theme={message.postcard?.theme}>
      <PostcardBackground>
        <ContextBadges context={message.postcard?.context} />
        <DecorationLayer decorations={message.postcard?.decorations} />
        <AudioPlayer audioUrl={message.audioUrl} />
        <MessageLabel label={message.postcard?.label} />
      </PostcardBackground>
    </ThemeProvider>
  );
};
```

#### Animation Performance

Animations can drain battery and cause jank. Guidelines:

```typescript
// Use native driver for smooth 60fps
const fadeAnim = useRef(new Animated.Value(0)).current;

Animated.timing(fadeAnim, {
  toValue: 1,
  duration: 300,
  useNativeDriver: true,  // Critical for performance
}).start();

// Reduce animations when battery is low
const { batteryLevel } = useBattery();
const enableAnimations = batteryLevel > 0.2;

// Pause animations when app backgrounded
const appState = useAppState();
useEffect(() => {
  if (appState !== 'active') {
    pauseAllAnimations();
  }
}, [appState]);
```

#### Rendering Layers

```
┌─────────────────────────────┐
│     Context Badges (top)     │  <- Text layer
├─────────────────────────────┤
│                             │
│    Decorations (floating)   │  <- Animation layer
│                             │
├─────────────────────────────┤
│      Audio Player           │  <- Interactive layer
├─────────────────────────────┤
│     Background Gradient     │  <- Base layer
└─────────────────────────────┘
```

### Data Size Optimization

Postcard metadata adds to message size. Keep it minimal.

```typescript
// Bad: Verbose postcard data
{
  postcard: {
    context: {
      weather: {
        condition: "sunny",
        description: "Clear skies with occasional clouds",
        temperature: 72,
        temperatureUnit: "F",
        humidity: 45,
        windSpeed: 5,
        // ... more fields
      }
    }
  }
}

// Good: Minimal postcard data
{
  postcard: {
    ctx: {
      w: "sunny",     // weather
      t: 72,          // temp
      l: "Brooklyn",  // location
      h: 14           // hour (derive timeOfDay)
    },
    th: "dawn",       // theme
    lb: "Morning"     // label
  }
}
```

Consider using short keys for frequently transmitted fields, or define a schema version for future-proofing.

---

## Alternative Approaches

### Alternative A: Server-Side Theme Rendering

Render postcard as image on server, send image to recipient.

```typescript
// Server generates postcard image
app.get('/messages/:id/postcard', async (req, res) => {
  const message = await Message.findById(req.params.id);
  const image = await renderPostcardImage(message);
  res.contentType('image/png').send(image);
});
```

**Pros**:
- Consistent rendering across devices
- No theme assets needed on client
- Can do complex graphics (e.g., custom fonts)

**Cons**:
- Server CPU cost
- No animations
- Larger payload (image vs. metadata)
- Can't adapt to screen size

**When to use**: For sharing postcards externally (social media, SMS)

### Alternative B: Minimal Context (No External APIs)

Skip weather/location APIs entirely—use only local data.

**Available locally**:
- Time of day
- Day of week
- Device motion (walking, stationary)
- Audio characteristics (loud, quiet)

```typescript
const captureContextLocal = (): PostcardContext => {
  return {
    timeOfDay: getTimeOfDay(new Date()),
    dayOfWeek: getDayOfWeek(new Date()),
    isWeekend: isWeekend(new Date()),
    // motion: await getMotionState(),  // Optional
  };
};
```

**Pros**:
- No API costs
- Works offline
- No privacy concerns
- Instant capture

**Cons**:
- Less contextual richness
- No weather ambience
- No location personalization

**Recommendation**: Good fallback, but weather/location add significant value.

### Alternative C: Recipient-Side Theme Selection

Let recipient choose how to view the postcard, ignoring sender's theme.

**Pros**:
- Recipient controls their experience
- Accessibility options (high contrast, no animation)
- Personal preference

**Cons**:
- Sender loses creative control
- "Postcard" metaphor breaks down
- More UI complexity

**Recommendation**: Offer as accessibility option, not default behavior.

### Alternative D: AI-Generated Themes

Use AI to generate unique theme based on message content/context.

```typescript
const generateTheme = async (context: PostcardContext, transcript: string): Promise<ThemeConfig> => {
  const prompt = `Generate a color palette and mood for a voice message recorded at ${context.timeOfDay} in ${context.weather} weather. The message says: "${transcript}"`;

  const response = await openai.complete(prompt);
  return parseThemeConfig(response);
};
```

**Pros**:
- Every postcard is unique
- Matches actual content/mood
- Differentiating feature

**Cons**:
- AI costs per message
- Inconsistent results
- Latency
- Potential inappropriate outputs

**When to use**: As premium feature or special occasion option.

### Alternative E: Location-Based Themes

Auto-select theme based on location type.

```typescript
const getLocationTheme = async (lat: number, lon: number): Promise<PostcardTheme> => {
  const placeType = await getPlaceType(lat, lon); // Uses Places API

  switch (placeType) {
    case 'beach': return 'sunny_beach';
    case 'mountain': return 'mountain_vista';
    case 'cafe': return 'cozy';
    case 'park': return 'nature';
    default: return 'minimal';
  }
};
```

**Pros**:
- More contextually relevant
- Delightful when accurate

**Cons**:
- Additional API calls (Places API)
- Inaccurate place detection
- Limited theme variety

**When to use**: As enhancement to existing theme selection.

---

## Testing Considerations

### API Integration Tests
- Weather API response parsing
- Geocoding accuracy
- Rate limit handling
- Cache hit/miss scenarios

### Offline Tests
- Context capture without network
- Deferred enrichment on upload
- Theme loading from cache

### Visual Tests
- Theme rendering on different screen sizes
- Dark mode compatibility
- Animation performance (60fps target)
- Memory usage with complex decorations

### Edge Cases
- Location permission denied
- Weather API returns unexpected condition
- Very long location names (truncation)
- Rapid theme switching

### User Flow Tests
- Quick send (no customization)
- Full customization flow
- Theme preview accuracy

---

## Monitoring & Observability

### Key Metrics

**Context Capture**:
- % of messages with weather context
- % of messages with location context
- API latency (weather, geocoding)
- Cache hit rates

**Theme Usage**:
- Theme selection distribution
- Customization rate (default vs. custom)
- Decoration usage frequency

**Performance**:
- Playback screen render time
- Animation frame rate
- Memory usage by theme

### Alerts
- Weather API error rate >10%
- Geocoding API latency >2s
- Theme asset download failures

### Cost Tracking
- API calls per day (weather, geocoding)
- Estimated monthly API costs
- Cache effectiveness (calls saved)

---

## Implementation Phases

### Phase 1: Basic Postcard View
- Playback screen with gradient backgrounds
- Time-of-day auto-theme
- Basic visual design

### Phase 2: Context Capture
- Weather integration (API)
- Location name capture
- Context display badges
- Privacy controls

### Phase 3: Sender Customization
- Theme selector UI
- Color palette options
- Message labels
- Decorative elements

### Phase 4: Polish & Animation
- Theme transitions
- Ambient animations (floating elements, weather effects)
- Sound-reactive visuals

### Phase 5: Advanced
- Custom theme creation
- Shared theme library
- Seasonal themes

---

## Design Principles

### Keep Voice Central

The postcard enhances but never overshadows the voice message. Visual elements should:
- Create atmosphere, not distraction
- Be subtle and tasteful
- Support the emotional tone

### Default to Beautiful

Auto-selected themes should always look good. User customization is optional polish, not required effort.

### Respect Privacy

Location and context sharing is a feature, not a requirement. Always give users control.

### Fast to Send

Customization should never slow down sending. Quick-send with auto-defaults must be effortless.

---

## Fun Future Ideas

- **Postcard Collections**: Save beautiful postcards from friends
- **Postcard Templates**: Pre-made themes for occasions (birthday, travel, cozy night)
- **Collaborative Postcards**: Friends contribute to a shared postcard
- **AR Postcards**: View postcard in AR space?
- **Postcard Printing**: Order physical prints of favorite audio postcards (with QR code to audio)

---

## Open Questions

1. How prominent should context badges be? (Subtle vs. visible)
2. Should postcards affect how messages appear in the inbox list?
3. Allow animated backgrounds or keep them static for battery?
4. Should recipients be able to change the theme for their viewing?
5. Weather API choice—free tier limitations?
