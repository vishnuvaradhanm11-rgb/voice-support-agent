import { useEffect, useRef } from "react"

export default function TestPanel() {
  const iframeRef = useRef(null)

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h2 className="text-lg font-medium mb-4">System Tests</h2>
      <p className="text-sm text-gray-400 mb-4">
        Auto-tests every part of your system from the browser with one click.
      </p>
      <iframe
        ref={iframeRef}
        src="/test-panel.html"
        className="w-full border-0 rounded-xl"
        style={{ height: "700px" }}
        title="System Test Panel"
      />
    </div>
  )
}
