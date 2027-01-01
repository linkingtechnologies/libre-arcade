// Stand-in for Boost in the oracle: std::array with boost::array's assign().
#pragma once
#include <array>
#include <cassert>
#include <cstddef>

namespace boost {
template <class T, std::size_t N> struct array {
	T elems[N];
	T &operator[](std::size_t i) { return elems[i]; }
	const T &operator[](std::size_t i) const { return elems[i]; }
	void assign(const T &v) { for (std::size_t i = 0; i < N; i++) elems[i] = v; }
	T *begin() { return elems; }
	T *end() { return elems + N; }
	const T *begin() const { return elems; }
	const T *end() const { return elems + N; }
	typedef std::reverse_iterator<T *> reverse_iterator;
	reverse_iterator rbegin() { return reverse_iterator(end()); }
	reverse_iterator rend() { return reverse_iterator(begin()); }
};
}
