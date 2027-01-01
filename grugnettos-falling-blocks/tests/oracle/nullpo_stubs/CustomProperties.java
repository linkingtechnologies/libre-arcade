// Stand-in: Field saves and loads itself with this; the oracle does neither.
package mu.nu.nullpo.util;

public class CustomProperties {
	public void setProperty(String k, int v) {}
	public void setProperty(String k, boolean v) {}
	public void setProperty(String k, String v) {}
	public int getProperty(String k, int v) { return v; }
	public boolean getProperty(String k, boolean v) { return v; }
	public String getProperty(String k, String v) { return v; }
}
