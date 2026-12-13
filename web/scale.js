import {replay} from '../app/replay.js'
self.onmessage=e=>self.postMessage(replay(e.data))
