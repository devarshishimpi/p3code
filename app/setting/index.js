AppSettingsPage({
  build() {
    return View(
      {
        style: {
          width: "100%",
          padding: "16px 14px",
          background: "#09090b",
          boxSizing: "border-box",
        },
      },
      [
        View(
          {
            style: {
              width: "100%",
              marginBottom: "16px",
              padding: "4px 2px",
            },
          },
          [
            Text({
              text: "P3 Code",
              style: {
                color: "#ffffff",
                fontSize: "20px",
                fontWeight: "700",
                letterSpacing: "-0.3px",
                marginBottom: "4px",
              },
            }),
            Text({
              text: "Portable 3 Code — usage, token, and quota monitor for your wrist.\n\nCompatible with T3 Code servers and Zepp OS 4.0+ watches (Amazfit T-Rex 3, Amazfit Bip 6). Requires an active Zepp App connection to sync; shows cached data when disconnected.",
              style: {
                color: "#a1a1aa",
                fontSize: "13px",
              },
            }),
          ],
        ),

        View(
          {
            style: {
              width: "100%",
              background: "#141417",
              border: "1px solid #27272a",
              borderRadius: "12px",
              padding: "16px",
              marginBottom: "16px",
              boxSizing: "border-box",
            },
          },
          [
            Text({
              text: "Device Pairing",
              style: {
                color: "#f4f4f5",
                fontSize: "15px",
                fontWeight: "600",
                marginBottom: "4px",
              },
            }),
            Text({
              text: "Enter your 6-digit pairing code or persistent Device Key from the web dashboard.",
              style: {
                color: "#a1a1aa",
                fontSize: "12px",
                lineHeight: "18px",
                marginBottom: "14px",
              },
            }),
            View(
              {
                style: {
                  width: "100%",
                  marginBottom: "14px",
                },
              },
              [
                TextInput({
                  label: "Pairing Code or Device Key",
                  placeholder: "e.g. 120323 or tz_live_...",
                  settingsKey: "deviceKey",
                  multiline: true,
                  rows: 2,
                  style: {
                    width: "100%",
                    minHeight: "60px",
                    boxSizing: "border-box",
                  },
                  inputStyle: {
                    width: "100%",
                    minHeight: "60px",
                    boxSizing: "border-box",
                    background: "#0d0d11",
                    color: "#ffffff",
                    borderRadius: "8px",
                    border: "1px solid #27272a",
                    padding: "8px 12px",
                    fontSize: "13px",
                  },
                  labelStyle: {
                    color: "#f4f4f5",
                    fontSize: "13px",
                    fontWeight: "600",
                    marginBottom: "6px",
                  },
                  subStyle: { color: "#71717a", fontSize: "11px" },
                }),
              ],
            ),
            Link(
              {
                source: "https://p3code.devarshi.dev/pair",
              },
              [
                View(
                  {
                    style: {
                      background: "#f4f4f5",
                      borderRadius: "8px",
                      padding: "12px 16px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxSizing: "border-box",
                      width: "100%",
                      textAlign: "center",
                      cursor: "pointer",
                    },
                  },
                  [
                    Text(
                      {
                        style: {
                          color: "#09090b",
                          fontSize: "13px",
                          fontWeight: "600",
                          textAlign: "center",
                        },
                      },
                      "Open Pairing Dashboard (Web)",
                    ),
                  ],
                ),
              ],
            ),
            View(
              {
                style: {
                  width: "100%",
                  marginTop: "10px",
                  textAlign: "center",
                },
              },
              [
                Link(
                  {
                    source: "https://p3code.devarshi.dev/pair",
                  },
                  [
                    Text(
                      {
                        style: {
                          color: "#38bdf8",
                          fontSize: "12px",
                          textAlign: "center",
                          textDecoration: "underline",
                        },
                      },
                      "https://p3code.devarshi.dev/pair",
                    ),
                  ],
                ),
              ],
            ),
          ],
        ),

        View(
          {
            style: {
              width: "100%",
              background: "#141417",
              border: "1px solid #27272a",
              borderRadius: "12px",
              padding: "16px",
              marginBottom: "16px",
              boxSizing: "border-box",
            },
          },
          [
            Text({
              text: "About & Privacy",
              style: {
                color: "#f4f4f5",
                fontSize: "14px",
                fontWeight: "600",
                marginBottom: "4px",
              },
            }),
            Text({
              text: "P3 Code (Portable 3 Code) is an independent, AGPL-3.0 open-source companion compatible with T3 Code on Zepp OS 4.0+, not affiliated with T3 Tools, Zepp Health, or Amazfit.\n\nData & Privacy: Requests use a scoped read-only session token routed through the hosted gateway (p3code.devarshi.dev) to return aggregated usage summaries. Revoke your device key anytime on the pairing dashboard and revoke the session token in T3 Code.\n\nFeedback & Support: me@devarshi.dev",
              style: {
                color: "#71717a",
                fontSize: "12px",
                lineHeight: "17px",
                marginBottom: "12px",
              },
            }),
            Link(
              {
                source: "https://p3code.devarshi.dev/privacy",
              },
              [
                View(
                  {
                    style: {
                      background: "#27272a",
                      borderRadius: "8px",
                      padding: "10px 16px",
                      marginBottom: "10px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxSizing: "border-box",
                      width: "100%",
                      textAlign: "center",
                      cursor: "pointer",
                    },
                  },
                  [
                    Text(
                      {
                        style: {
                          color: "#38bdf8",
                          fontSize: "12px",
                          fontWeight: "600",
                          textAlign: "center",
                        },
                      },
                      "Privacy Policy (p3code.devarshi.dev/privacy)",
                    ),
                  ],
                ),
              ],
            ),
            Link(
              {
                source: "https://github.com/devarshishimpi/t3zepp",
              },
              [
                View(
                  {
                    style: {
                      background: "#27272a",
                      borderRadius: "8px",
                      padding: "10px 16px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxSizing: "border-box",
                      width: "100%",
                      textAlign: "center",
                      cursor: "pointer",
                    },
                  },
                  [
                    Text(
                      {
                        style: {
                          color: "#f4f4f5",
                          fontSize: "12px",
                          fontWeight: "500",
                          textAlign: "center",
                        },
                      },
                      "GitHub: devarshishimpi/t3zepp",
                    ),
                  ],
                ),
              ],
            ),
          ],
        ),
      ],
    );
  },
});
