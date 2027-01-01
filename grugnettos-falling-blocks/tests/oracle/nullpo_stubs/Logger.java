// Stand-in for log4j, for building NullpoMino's classes in the oracle.
package org.apache.log4j;

public class Logger {
	public static Logger getLogger(Class<?> c) { return new Logger(); }
	public void debug(Object o) {}
	public void debug(Object o, Throwable t) {}
	public void info(Object o) {}
	public void warn(Object o) {}
	public void error(Object o) {}
	public void error(Object o, Throwable t) {}
}
