// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Preloaded into the untouched original game. It takes the place of the SFML functions that read the clock, the
// keyboard and the sound card, so that a run is decided by a script alone:
//   - time advances by 16667 microseconds at every displayed frame;
//   - the events are those of the script (SCRIPT: lines "frame key NAME" or "frame text CODE"), until frame END;
//   - every displayed frame is hashed (and dumped when listed in DUMP);
//   - every call that starts, stops or changes a sound is written down.
// The log goes to the file LOG.

#include <SFML/Audio.hpp>
#include <SFML/Graphics.hpp>
#include <GL/gl.h>
#include <dlfcn.h>

#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <map>
#include <set>
#include <string>
#include <vector>

namespace {

const std::int64_t FRAME = 16667;

struct State {
    std::int64_t now = 0;
    long frame = 0;
    long end = 0;
    std::multimap<long, sf::Event> script;
    std::set<long> dump;
    std::string dumpDir;
    FILE* log = nullptr;
    std::map<const sf::Sound*, std::int64_t> playing;

    State() {
        log = std::fopen(std::getenv("LOG"), "w");
        end = std::atol(std::getenv("END"));
        if (const char* dir = std::getenv("DUMPDIR")) dumpDir = dir;
        if (const char* list = std::getenv("DUMP")) {
            for (char* next = const_cast<char*>(list); *next;) {
                dump.insert(std::strtol(next, &next, 10));
                while (*next == ' ' || *next == ',') ++next;
            }
        }
        FILE* file = std::fopen(std::getenv("SCRIPT"), "r");
        long at;
        char kind[16], value[32];
        const std::map<std::string, sf::Keyboard::Key> keys = {
            {"Return", sf::Keyboard::Return}, {"Space", sf::Keyboard::Space}, {"Escape", sf::Keyboard::Escape},
            {"Up", sf::Keyboard::Up}, {"Down", sf::Keyboard::Down}, {"Left", sf::Keyboard::Left},
            {"Right", sf::Keyboard::Right}, {"BackSpace", sf::Keyboard::BackSpace}, {"W", sf::Keyboard::W},
            {"A", sf::Keyboard::A}, {"S", sf::Keyboard::S}, {"D", sf::Keyboard::D},
        };
        while (file && std::fscanf(file, "%ld %15s %31s", &at, kind, value) == 3) {
            sf::Event event;
            std::memset(&event, 0, sizeof event);
            if (std::strcmp(kind, "key") == 0) {
                event.type = sf::Event::KeyPressed;
                event.key.code = keys.at(value);
            } else {
                event.type = sf::Event::TextEntered;
                event.text.unicode = std::atoi(value);
            }
            script.insert({at, event});
        }
        if (file) std::fclose(file);
    }
};

State& state() {
    static State instance;
    return instance;
}

std::int64_t& startOf(const sf::Clock* clock) {
    static_assert(sizeof(sf::Clock) == sizeof(std::int64_t), "sf::Clock is one 64-bit time");
    return *reinterpret_cast<std::int64_t*>(const_cast<sf::Clock*>(clock));
}

// The sounds are told apart by their length, which the log carries.
const char* nameOf(const sf::Sound* sound, char* into) {
    std::snprintf(into, 32, "%llu", static_cast<unsigned long long>(sound->getBuffer()->getSampleCount()));
    return into;
}

}  // namespace

namespace sf {

Clock::Clock() { startOf(this) = state().now; }

Time Clock::getElapsedTime() const { return microseconds(state().now - startOf(this)); }

Time Clock::restart() {
    Time elapsed = getElapsedTime();
    startOf(this) = state().now;
    return elapsed;
}

void Window::setFramerateLimit(unsigned int) {}

bool Window::pollEvent(Event& event) {
    State& s = state();
    auto found = s.script.find(s.frame);
    if (found == s.script.end()) return false;
    event = found->second;
    s.script.erase(found);
    return true;
}

void Window::display() {
    State& s = state();
    const Vector2u size = getSize();
    std::vector<unsigned char> pixels(size.x * size.y * 3);
    glPixelStorei(GL_PACK_ALIGNMENT, 1);
    glReadPixels(0, 0, size.x, size.y, GL_RGB, GL_UNSIGNED_BYTE, pixels.data());
    std::uint32_t hash = 2166136261u;  // FNV-1a, rows from the top
    const std::size_t row = size.x * 3;
    for (unsigned y = 0; y < size.y; ++y) {
        const unsigned char* line = pixels.data() + (size.y - 1 - y) * row;
        for (std::size_t i = 0; i < row; ++i) hash = (hash ^ line[i]) * 16777619u;
    }
    std::fprintf(s.log, "F %ld %08x\n", s.frame, hash);
    if (s.dump.count(s.frame)) {
        const std::string path = s.dumpDir + "/" + std::to_string(s.frame) + ".rgb";
        FILE* file = std::fopen(path.c_str(), "wb");
        for (unsigned y = 0; y < size.y; ++y) std::fwrite(pixels.data() + (size.y - 1 - y) * row, 1, row, file);
        std::fclose(file);
    }
    static auto real = reinterpret_cast<void (*)(Window*)>(dlsym(RTLD_NEXT, "_ZN2sf6Window7displayEv"));
    real(this);
    s.now += FRAME;
    ++s.frame;
    if (s.frame >= s.end) {
        std::fclose(s.log);
        std::_Exit(0);
    }
}

void Sound::play() {
    char name[32];
    state().playing[this] = state().now;
    std::fprintf(state().log, "S %ld play %s %d %d\n", state().frame, nameOf(this, name), getLoop() ? 1 : 0,
                 static_cast<int>(getVolume()));
}

void Sound::stop() {
    char name[32];
    // Sounds are also stopped while they are destroyed, after their buffers are gone: only what plays is written.
    if (!state().playing.erase(this)) return;
    std::fprintf(state().log, "S %ld stop %s\n", state().frame, nameOf(this, name));
}

SoundSource::Status Sound::getStatus() const {
    auto found = state().playing.find(this);
    if (found == state().playing.end()) return Stopped;
    if (!getLoop() && state().now - found->second >= getBuffer()->getDuration().asMicroseconds()) return Stopped;
    return Playing;
}

// The base class of a sound also calls this while the sound is being built or copied: only what plays is written, and
// its volume is carried by the line that starts it otherwise.
void SoundSource::setVolume(float volume) {
    static auto real = reinterpret_cast<void (*)(SoundSource*, float)>(dlsym(RTLD_NEXT, "_ZN2sf11SoundSource9setVolumeEf"));
    real(this, volume);
    const Sound* sound = static_cast<const Sound*>(this);
    if (!state().playing.count(sound)) return;
    char name[32];
    std::fprintf(state().log, "S %ld volume %s %d\n", state().frame, nameOf(sound, name), static_cast<int>(volume));
}

}  // namespace sf
