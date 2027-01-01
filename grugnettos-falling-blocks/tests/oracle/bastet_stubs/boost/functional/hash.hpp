// Stand-in for Boost in the oracle: hash_value() of an int and of an enum.
#pragma once
#include <cstddef>
#include <functional>
#include <iterator>
#include <algorithm>

namespace boost {
inline std::size_t hash_value(int v) { return static_cast<std::size_t>(v); }
}
using boost::hash_value;
