import { useEffect } from 'react'
import firebase from 'firebase/compat/app'
import 'firebase/compat/database'
import Hls from 'hls.js'

let started = false

export default function App() {
  useEffect(() => {
    if (started) return
    started = true
    // Same globals the original page got from the <script> CDN tags
    window.firebase = firebase
    window.Hls = Hls
    // Original application logic, unchanged; it mounts into #app and #modal below
    import('./legacy/app.js')
  }, [])

  return (
    <>
      <div id="app"></div>
      <div id="modal"></div>
    </>
  )
}
