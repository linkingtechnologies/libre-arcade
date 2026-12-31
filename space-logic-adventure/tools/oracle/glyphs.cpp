// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Takes from SFML the glyphs of the game's font as SFML itself draws them: for every size and outline the game uses,
// the metrics and the picture of each character with its one pixel of padding, gathered into one atlas.
//
// usage: glyphs FONT.ttf atlas.png glyphs.json

#include <SFML/Graphics.hpp>

#include <algorithm>
#include <cstdio>
#include <string>
#include <vector>

int main(int argc, char** argv) {
    if (argc != 4) return 2;
    sf::Context context;
    sf::Font font;
    if (!font.loadFromFile(argv[1])) return 1;

    // size, outline: the pairs the game draws
    const std::vector<std::pair<unsigned, int>> styles = {
        {30, 2}, {40, 1}, {40, 2}, {45, 2}, {50, 1}, {50, 2}, {60, 3}, {75, 3}, {80, 3}, {90, 3},
    };
    std::vector<sf::Uint32> characters;
    for (sf::Uint32 c = 32; c < 127; ++c) characters.push_back(c);
    for (sf::Uint32 c : {0xC0, 0xC8, 0xC9, 0xCC, 0xD2, 0xD9, 0xE0, 0xE8, 0xE9, 0xEC, 0xF2, 0xF9, 0x2019, 0x2026}) {
        characters.push_back(c);
    }

    const unsigned width = 1024;
    unsigned x = 0, y = 0, rowHeight = 0;
    std::vector<std::pair<sf::Image, sf::Vector2u>> pieces;
    std::string json = "{\n";
    bool firstStyle = true;

    for (auto [size, outline] : styles) {
        for (int thickness : {0, outline}) {
            // Load every glyph first: the page texture may grow while loading.
            for (sf::Uint32 c : characters) font.getGlyph(c, size, false, static_cast<float>(thickness));
            const sf::Image page = font.getTexture(size).copyToImage();
            json += std::string(firstStyle ? "" : ",\n") + "\"" + std::to_string(size) + "/" + std::to_string(thickness) + "\": {";
            firstStyle = false;
            bool first = true;
            for (sf::Uint32 c : characters) {
                const sf::Glyph& glyph = font.getGlyph(c, size, false, static_cast<float>(thickness));
                const unsigned w = glyph.textureRect.width + 2, h = glyph.textureRect.height + 2;
                if (x + w > width) {
                    x = 0;
                    y += rowHeight;
                    rowHeight = 0;
                }
                sf::Image piece;
                piece.create(w, h, sf::Color(255, 255, 255, 0));
                piece.copy(page, 0, 0, sf::IntRect(glyph.textureRect.left - 1, glyph.textureRect.top - 1, w, h));
                pieces.push_back({piece, {x, y}});
                char entry[200];
                // advance, bounds left, top, width, height, texture width, height, position in the atlas
                std::snprintf(entry, sizeof entry, "%s\"%u\": [%g, %g, %g, %g, %g, %d, %d, %u, %u]", first ? "" : ", ", c,
                              glyph.advance, glyph.bounds.left, glyph.bounds.top, glyph.bounds.width, glyph.bounds.height,
                              glyph.textureRect.width, glyph.textureRect.height, x, y);
                json += entry;
                first = false;
                x += w;
                rowHeight = std::max(rowHeight, h);
            }
            json += "}";
        }
        for (sf::Uint32 a : characters) {
            for (sf::Uint32 b : characters) {
                if (font.getKerning(a, b, size) != 0) {
                    std::fprintf(stderr, "kerning %u %u %u\n", size, a, b);
                    return 1;
                }
            }
        }
    }
    json += "\n}\n";

    sf::Image atlas;
    atlas.create(width, y + rowHeight, sf::Color(255, 255, 255, 0));
    for (const auto& [image, at] : pieces) atlas.copy(image, at.x, at.y);
    if (!atlas.saveToFile(argv[2])) return 1;
    FILE* file = std::fopen(argv[3], "w");
    std::fputs(json.c_str(), file);
    std::fclose(file);
    return 0;
}
