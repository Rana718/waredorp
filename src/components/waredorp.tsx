"use client"
import type React from "react"
import { useRef, useEffect, useState, useCallback } from "react"
import * as THREE from "three"

const WardrobeScene: React.FC = () => {
    const mountRef = useRef<HTMLDivElement>(null)
    const sceneRef = useRef<THREE.Scene>(null)
    const cameraRef = useRef<THREE.PerspectiveCamera>(null)
    const wardrobeDoorLeftRef = useRef<THREE.Group | undefined>(undefined)
    const wardrobeDoorRightRef = useRef<THREE.Group | undefined>(undefined)
    const drawer1Ref = useRef<THREE.Group | undefined>(undefined)
    const drawer2Ref = useRef<THREE.Group | undefined>(undefined)
    const drawer3Ref = useRef<THREE.Group | undefined>(undefined)
    const bulbLightRef = useRef<THREE.PointLight | undefined>(undefined)
    const bulbMeshRef = useRef<THREE.Mesh | undefined>(undefined)
    const switchRef = useRef<THREE.Group | undefined>(undefined)
    const mouseLight = useRef<THREE.PointLight>(null)
    const [isLightOn, setIsLightOn] = useState(false)
    const [leftDoorOpen, setLeftDoorOpen] = useState(false)
    const [rightDoorOpen, setRightDoorOpen] = useState(false)
    const [drawer1Open, setDrawer1Open] = useState(false)
    const [drawer2Open, setDrawer2Open] = useState(false)
    const [drawer3Open, setDrawer3Open] = useState(false)
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 })
    const mouseRef = useRef(new THREE.Vector2())
    const raycasterRef = useRef(new THREE.Raycaster())
    const frameId = useRef<number>(0)
    const lastFrameTime = useRef<number>(0)
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null)

    const drawerOriginalPositions = useRef<{ [key: string]: number }>({
        drawer1: 0,
        drawer2: 0,
        drawer3: 0,
    })

    const animateDoor = useCallback((door: THREE.Group, isOpen: boolean, isLeft: boolean) => {
        if (!door) return

        const targetRotation = isOpen ? (isLeft ? -Math.PI / 2.2 : Math.PI / 2.2) : 0
        const startRotation = door.rotation.y
        const startTime = Date.now()
        const duration = 1200

        const animate = () => {
            const elapsed = Date.now() - startTime
            const progress = Math.min(elapsed / duration, 1)
            const easeProgress = 1 - Math.pow(1 - progress, 4)

            door.rotation.y = startRotation + (targetRotation - startRotation) * easeProgress

            if (progress < 1) {
                requestAnimationFrame(animate)
            }
        }
        animate()
    }, [])

    const animateDrawer = useCallback((drawer: THREE.Group, isOpen: boolean, drawerType: string) => {
        if (!drawer) return

        const originalPosition = drawerOriginalPositions.current[drawerType]
        const targetPosition = isOpen ? originalPosition + 1.2 : originalPosition
        const startPosition = drawer.position.z
        const startTime = Date.now()
        const duration = 1000

        const animate = () => {
            const elapsed = Date.now() - startTime
            const progress = Math.min(elapsed / duration, 1)
            const easeProgress = 1 - Math.pow(1 - progress, 3)

            drawer.position.z = startPosition + (targetPosition - startPosition) * easeProgress

            if (progress < 1) {
                requestAnimationFrame(animate)
            }
        }
        animate()
    }, [])

    const materialCache = useRef<{ [key: string]: THREE.Material }>({})
    const geometryCache = useRef<{ [key: string]: THREE.BufferGeometry }>({})

    const createOptimizedMaterial = useCallback((type: string, color: number, options: any = {}) => {
        const key = `${type}_${color}_${JSON.stringify(options)}`
        if (materialCache.current[key]) {
            return materialCache.current[key]
        }

        let material: THREE.Material
        switch (type) {
            case "wood":
                material = new THREE.MeshLambertMaterial({
                    color,
                    ...options,
                })
                break
            case "metal":
                material = new THREE.MeshPhongMaterial({
                    color,
                    shininess: 120,
                    specular: 0x666666,
                    reflectivity: 0.4,
                    ...options,
                })
                break
            case "glass":
                material = new THREE.MeshPhongMaterial({
                    color,
                    transparent: true,
                    opacity: 0.9,
                    shininess: 200,
                    specular: 0x888888,
                    reflectivity: 0.2,
                    ...options,
                })
                break
            default:
                material = new THREE.MeshLambertMaterial({ color, ...options })
        }

        materialCache.current[key] = material
        return material
    }, [])

    const createOptimizedGeometry = useCallback((type: string, ...params: number[]) => {
        const key = `${type}_${params.join("_")}`
        if (geometryCache.current[key]) {
            return geometryCache.current[key]
        }

        let geometry: THREE.BufferGeometry
        switch (type) {
            case "box":
                geometry = new THREE.BoxGeometry(params[0], params[1], params[2], 1, 1, 1) // Reduced segments
                break
            case "cylinder":
                geometry = new THREE.CylinderGeometry(params[0], params[1], params[2], 8, 1) // Reduced segments
                break
            case "sphere":
                geometry = new THREE.SphereGeometry(params[0], 12, 8) // Reduced segments
                break
            default:
                geometry = new THREE.BoxGeometry(1, 1, 1)
        }

        geometryCache.current[key] = geometry
        return geometry
    }, [])

    const handleMouseMove = useCallback((event: MouseEvent) => {
        const now = Date.now()
        if (now - lastFrameTime.current < 32) return
        lastFrameTime.current = now

        const rect = mountRef.current?.getBoundingClientRect()
        if (!rect || !cameraRef.current || !sceneRef.current) return

        const x = ((event.clientX - rect.left) / rect.width) * 2 - 1
        const y = -((event.clientY - rect.top) / rect.height) * 2 + 1

        setMousePos({ x: event.clientX, y: event.clientY })

        if (mouseLight.current) {
            const vector = new THREE.Vector3(x, y, 0.5)
            vector.unproject(cameraRef.current)
            const dir = vector.sub(cameraRef.current.position).normalize()
            const distance = -cameraRef.current.position.z / dir.z
            const pos = cameraRef.current.position.clone().add(dir.multiplyScalar(distance))
            mouseLight.current.position.copy(pos)
            mouseLight.current.position.z = 2
        }
    }, [])

    const handleClick = useCallback(
        (event: MouseEvent) => {
            if (!cameraRef.current || !sceneRef.current) return

            const rect = mountRef.current?.getBoundingClientRect()
            if (!rect) return

            mouseRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
            mouseRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

            raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current)
            const intersects = raycasterRef.current.intersectObjects(sceneRef.current.children, true)

            if (intersects.length > 0) {
                const validIntersect = intersects.find((intersect) => intersect.object.userData.type)
                if (!validIntersect) return

                const clickedObject = validIntersect.object
                const objectType = clickedObject.userData.type

                switch (objectType) {
                    case "switch":
                        setIsLightOn((prev) => !prev)
                        break
                    case "leftDoor":
                        setLeftDoorOpen((prev) => {
                            const newState = !prev
                            animateDoor(wardrobeDoorLeftRef.current!, newState, true)
                            return newState
                        })
                        break
                    case "rightDoor":
                        setRightDoorOpen((prev) => {
                            const newState = !prev
                            animateDoor(wardrobeDoorRightRef.current!, newState, false)
                            return newState
                        })
                        break
                    case "drawer1":
                        setDrawer1Open((prev) => {
                            const newState = !prev
                            animateDrawer(drawer1Ref.current!, newState, "drawer1")
                            return newState
                        })
                        break
                    case "drawer2":
                        setDrawer2Open((prev) => {
                            const newState = !prev
                            animateDrawer(drawer2Ref.current!, newState, "drawer2")
                            return newState
                        })
                        break
                    case "drawer3":
                        setDrawer3Open((prev) => {
                            const newState = !prev
                            animateDrawer(drawer3Ref.current!, newState, "drawer3")
                            return newState
                        })
                        break
                }
            }
        },
        [animateDoor, animateDrawer],
    )

    useEffect(() => {
        if (!mountRef.current) return

        const scene = new THREE.Scene()
        scene.background = new THREE.Color(0x1a1a1a)
        scene.fog = new THREE.Fog(0x1a1a1a, 15, 45)
        sceneRef.current = scene

        const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000)
        camera.position.set(0, 3, 10)
        camera.lookAt(0, 3, 0)
        cameraRef.current = camera

        const renderer = new THREE.WebGLRenderer({
            antialias: window.devicePixelRatio <= 1,
            alpha: false,
            powerPreference: "high-performance",
            stencil: false,
            depth: true,
        })
        renderer.setSize(window.innerWidth, window.innerHeight)
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
        renderer.shadowMap.enabled = true
        renderer.shadowMap.type = THREE.PCFShadowMap
        renderer.outputColorSpace = THREE.SRGBColorSpace
        renderer.toneMapping = THREE.ACESFilmicToneMapping
        renderer.toneMappingExposure = 1.2
        renderer.info.autoReset = false
        renderer.sortObjects = true
        mountRef.current.appendChild(renderer.domElement)
        rendererRef.current = renderer

        const ambientLight = new THREE.AmbientLight(0x404040, 2.5)
        scene.add(ambientLight)

        const directionalLight = new THREE.DirectionalLight(0xfff4e6, 2.0)
        directionalLight.position.set(5, 10, 5)
        directionalLight.castShadow = true
        directionalLight.shadow.mapSize.width = 2048
        directionalLight.shadow.mapSize.height = 2048
        directionalLight.shadow.camera.near = 0.5
        directionalLight.shadow.camera.far = 50
        directionalLight.shadow.camera.left = -10
        directionalLight.shadow.camera.right = 10
        directionalLight.shadow.camera.top = 10
        directionalLight.shadow.camera.bottom = -10
        directionalLight.shadow.bias = -0.0005
        scene.add(directionalLight)

        const fillLight = new THREE.DirectionalLight(0x87ceeb, 1.2)
        fillLight.position.set(-5, 8, 3)
        scene.add(fillLight)

        const mouseLightColor = new THREE.PointLight(0x87ceeb, 0.3, 8)
        mouseLightColor.position.set(0, 0, 2)
        mouseLightColor.decay = 1.5
        mouseLight.current = mouseLightColor
        scene.add(mouseLightColor)

        const wardrobeMaterial = createOptimizedMaterial("wood", 0x8b4513, {
            shininess: 5,
            specular: 0x111111,
        })

        const doorMaterial = createOptimizedMaterial("wood", 0x9d5a2a, {
            shininess: 8,
            specular: 0x222222,
        })

        const handleMaterial = createOptimizedMaterial("metal", 0xe6e6e6, {
            shininess: 150,
            specular: 0x999999,
            reflectivity: 0.5,
        })

        const panelMaterial = createOptimizedMaterial("wood", 0xa0522d, {
            shininess: 12,
            specular: 0x333333,
        })

        const drawerMaterial = createOptimizedMaterial("wood", 0x7a4a2a, {
            shininess: 10,
            specular: 0x222222,
        })

        const drawerFrontMaterial = createOptimizedMaterial("wood", 0x8b5a3c, {
            shininess: 15,
            specular: 0x444444,
        })

        const wardrobeGeometry = createOptimizedGeometry("box", 6, 6, 2)
        const wardrobe = new THREE.Mesh(wardrobeGeometry, wardrobeMaterial)
        wardrobe.position.set(0, 3, -2)
        wardrobe.castShadow = true
        wardrobe.receiveShadow = true
        scene.add(wardrobe)

        const doorGeometry = createOptimizedGeometry("box", 2.6, 5.5, 0.15)
        const panelGeometry = createOptimizedGeometry("box", 2, 5, 0.05)
        const handleGeometry = createOptimizedGeometry("cylinder", 0.03, 0.03, 0.3)

        const leftDoorGroup = new THREE.Group()
        const leftDoor = new THREE.Mesh(doorGeometry, doorMaterial)
        leftDoor.position.x = 1.4
        leftDoor.userData.type = "leftDoor"
        leftDoor.castShadow = true

        const leftPanel = new THREE.Mesh(panelGeometry, panelMaterial)
        leftPanel.position.set(1.4, 0, 0.1)
        leftPanel.userData.type = "leftDoor"

        const leftHandle = new THREE.Mesh(handleGeometry, handleMaterial)
        leftHandle.rotation.z = Math.PI / 2
        leftHandle.position.set(2.5, 0, 0.15)
        leftHandle.userData.type = "leftDoor"
        leftHandle.castShadow = true

        leftDoorGroup.add(leftDoor)
        leftDoorGroup.add(leftPanel)
        leftDoorGroup.add(leftHandle)
        leftDoorGroup.position.set(-2.8, 3, -1.05)
        wardrobeDoorLeftRef.current = leftDoorGroup
        scene.add(leftDoorGroup)

        const rightDoorGroup = new THREE.Group()
        const rightDoor = new THREE.Mesh(doorGeometry, doorMaterial)
        rightDoor.position.x = -1.4
        rightDoor.userData.type = "rightDoor"
        rightDoor.castShadow = true

        const rightPanel = new THREE.Mesh(panelGeometry, panelMaterial)
        rightPanel.position.set(-1.4, 0, 0.1)
        rightPanel.userData.type = "rightDoor"

        const rightHandle = new THREE.Mesh(handleGeometry, handleMaterial)
        rightHandle.rotation.z = Math.PI / 2
        rightHandle.position.set(-2.5, 0, 0.15)
        rightHandle.userData.type = "rightDoor"
        rightHandle.castShadow = true

        rightDoorGroup.add(rightDoor)
        rightDoorGroup.add(rightPanel)
        rightDoorGroup.add(rightHandle)
        rightDoorGroup.position.set(2.8, 3, -1.05)
        wardrobeDoorRightRef.current = rightDoorGroup
        scene.add(rightDoorGroup)

        const drawerBaseGeometry = createOptimizedGeometry("box", 6, 3.5, 2)
        const drawerBase = new THREE.Mesh(drawerBaseGeometry, wardrobeMaterial)
        drawerBase.position.set(0, -1.25, -2)
        drawerBase.castShadow = true
        drawerBase.receiveShadow = true
        scene.add(drawerBase)

        const drawerBoxGeometry = createOptimizedGeometry("box", 5.5, 0.8, 1.8)
        const drawerFrontGeometry = createOptimizedGeometry("box", 5.5, 0.8, 0.1)
        const drawerHandleGeometry = createOptimizedGeometry("cylinder", 0.02, 0.02, 0.8)

        const createDrawer = (yPos: number, type: string, ref: React.MutableRefObject<THREE.Group | undefined>) => {
            const drawerGroup = new THREE.Group()

            const drawer = new THREE.Mesh(drawerBoxGeometry, drawerMaterial)
            drawer.userData.type = type
            drawer.castShadow = true

            const front = new THREE.Mesh(drawerFrontGeometry, drawerFrontMaterial)
            front.position.z = 0.95
            front.userData.type = type
            front.castShadow = true

            const drawerHandle = new THREE.Mesh(drawerHandleGeometry, handleMaterial)
            drawerHandle.rotation.z = Math.PI / 2
            drawerHandle.position.set(0, 0, 1.05)
            drawerHandle.userData.type = type
            drawerHandle.castShadow = true

            drawerGroup.add(drawer)
            drawerGroup.add(front)
            drawerGroup.add(drawerHandle)
            drawerGroup.position.set(0, yPos, -2)

            drawerOriginalPositions.current[type] = -2

            ref.current = drawerGroup
            scene.add(drawerGroup)
        }

        createDrawer(-0.5, "drawer1", drawer1Ref)
        createDrawer(-1.5, "drawer2", drawer2Ref)
        createDrawer(-2.5, "drawer3", drawer3Ref)

        const switchGroup = new THREE.Group()

        const switchPlateGeometry = createOptimizedGeometry("box", 0.3, 0.4, 0.05)
        const switchPlateMaterial = createOptimizedMaterial("metal", 0xf5f5f5, { shininess: 80 })
        const switchPlate = new THREE.Mesh(switchPlateGeometry, switchPlateMaterial)
        switchPlate.userData.type = "switch"
        switchPlate.castShadow = true

        const switchToggleGeometry = createOptimizedGeometry("box", 0.15, 0.08, 0.03)
        const switchToggleMaterial = createOptimizedMaterial("metal", 0xe8e8e8, { shininess: 100 })
        const switchToggle = new THREE.Mesh(switchToggleGeometry, switchToggleMaterial)
        switchToggle.position.set(0, isLightOn ? 0.05 : -0.05, 0.04)
        switchToggle.userData.type = "switch"
        switchToggle.castShadow = true

        switchGroup.add(switchPlate)
        switchGroup.add(switchToggle)
        switchGroup.position.set(4, 4, -1)
        switchRef.current = switchGroup
        scene.add(switchGroup)

        const bulbGeometry = createOptimizedGeometry("sphere", 0.15)
        const bulbMaterial = createOptimizedMaterial("glass", 0xffffff, {
            emissive: 0x222222,
            shininess: 200,
            transparent: true,
            opacity: 0.95,
            reflectivity: 0.2,
        })
        const bulbMesh = new THREE.Mesh(bulbGeometry, bulbMaterial)
        bulbMesh.position.set(0, 8.2, 0)
        bulbMesh.castShadow = false
        bulbMesh.receiveShadow = false
        bulbMeshRef.current = bulbMesh
        scene.add(bulbMesh)

        const socketGeometry = createOptimizedGeometry("cylinder", 0.08, 0.12, 0.2)
        const socketMaterial = createOptimizedMaterial("metal", 0x2a2a2a, { shininess: 60 })
        const socket = new THREE.Mesh(socketGeometry, socketMaterial)
        socket.position.set(0, 8.4, 0)
        socket.castShadow = true
        scene.add(socket)

        const fixtureGeometry = createOptimizedGeometry("cylinder", 0.3, 0.2, 0.1)
        const fixtureMaterial = createOptimizedMaterial("metal", 0x4a4a4a, { shininess: 80 })
        const fixture = new THREE.Mesh(fixtureGeometry, fixtureMaterial)
        fixture.position.set(0, 8.6, 0)
        fixture.castShadow = true
        scene.add(fixture)

        const pointLight = new THREE.PointLight(0xfff4e6, isLightOn ? 15.0 : 0, 60)
        pointLight.position.set(0, 8.5, 0)
        pointLight.castShadow = true
        pointLight.shadow.mapSize.width = 1024
        pointLight.shadow.mapSize.height = 1024
        pointLight.shadow.camera.near = 0.5
        pointLight.shadow.camera.far = 60
        pointLight.shadow.bias = -0.0001
        pointLight.decay = 0.6
        bulbLightRef.current = pointLight
        scene.add(pointLight)

        let lastRenderTime = 0
        const targetFPS = 60
        const frameInterval = 1000 / targetFPS

        const animate = (currentTime: number) => {
            frameId.current = requestAnimationFrame(animate)

            if (currentTime - lastRenderTime < frameInterval) return
            lastRenderTime = currentTime

            if (bulbLightRef.current && isLightOn) {
                bulbLightRef.current.intensity = 14.0 + Math.sin(currentTime * 0.002) * 1.0
            }

            const renderer = rendererRef.current
            if (renderer) {
                renderer.render(scene, camera)
                renderer.info.reset()
            }
        }
        animate(0)

        const handleResize = () => {
            const camera = cameraRef.current
            if (!camera) return
            camera.aspect = window.innerWidth / window.innerHeight
            camera.updateProjectionMatrix()
            rendererRef.current?.setSize(window.innerWidth, window.innerHeight)
        }

        window.addEventListener("resize", handleResize, { passive: true })
        const rendererDomElement = rendererRef.current?.domElement
        if (rendererDomElement) {
            rendererDomElement.addEventListener("click", handleClick, { passive: true })
            rendererDomElement.addEventListener("mousemove", handleMouseMove, { passive: true })
        }

        return () => {
            if (frameId.current) {
                cancelAnimationFrame(frameId.current)
            }
            window.removeEventListener("resize", handleResize)
            const rendererDomElement = rendererRef.current?.domElement
            if (rendererDomElement) {
                rendererDomElement.removeEventListener("click", handleClick)
                rendererDomElement.removeEventListener("mousemove", handleMouseMove)
            }
            const mount = mountRef.current
            if (mount && rendererDomElement) {
                mount.removeChild(rendererDomElement)
            }

            const scene = sceneRef.current
            if (scene) {
                scene.traverse((object) => {
                    if (object instanceof THREE.Mesh) {
                        object.geometry.dispose()
                        if (Array.isArray(object.material)) {
                            object.material.forEach((material) => material.dispose())
                        } else {
                            object.material.dispose()
                        }
                    }
                })
            }

            Object.values(materialCache.current).forEach((material) => material.dispose())
            Object.values(geometryCache.current).forEach((geometry) => geometry.dispose())
            materialCache.current = {}
            geometryCache.current = {}

            rendererRef.current?.dispose()
        }
    }, [
        handleClick,
        handleMouseMove,
        animateDoor,
        animateDrawer,
        isLightOn,
        createOptimizedMaterial,
        createOptimizedGeometry,
    ])

    useEffect(() => {
        if (bulbLightRef.current && bulbMeshRef.current) {
            if (isLightOn) {
                bulbLightRef.current.intensity = 15.0
                    ; (bulbMeshRef.current.material as THREE.MeshPhongMaterial).emissive.setHex(0xffff66)
                    ; (bulbMeshRef.current.material as THREE.MeshPhongMaterial).color.setHex(0xfff8dc)
            } else {
                bulbLightRef.current.intensity = 0
                    ; (bulbMeshRef.current.material as THREE.MeshPhongMaterial).emissive.setHex(0x111111)
                    ; (bulbMeshRef.current.material as THREE.MeshPhongMaterial).color.setHex(0xffffff)
            }
        }

        if (switchRef.current) {
            const switchToggle = switchRef.current.children[1]
            if (switchToggle) {
                switchToggle.position.y = isLightOn ? 0.05 : -0.05
            }
        }
    }, [isLightOn])

    return (
        <div className="w-full h-screen relative overflow-hidden bg-gray-800">
            <div ref={mountRef} className="w-full h-full cursor-none" />

            <div className="fixed top-4 right-4 z-40 bg-white border border-black rounded-sm p-3 shadow-lg">
                <h3 className="text-black font-semibold text-base mb-2 text-center">Wardrobe Controls</h3>

                <div className="mb-3">
                    <h4 className="text-black text-xs font-medium mb-2 uppercase tracking-wide">Doors</h4>
                    <div className="space-y-2">
                        <button
                            onClick={() => {
                                setLeftDoorOpen(prev => {
                                    const newState = !prev
                                    animateDoor(wardrobeDoorLeftRef.current!, newState, true)
                                    return newState
                                })
                            }}
                            className="w-full px-3 py-2 rounded-sm font-medium transition-all duration-200 cursor-pointer bg-black text-white hover:bg-gray-800 border border-black"
                        >
                            {leftDoorOpen ? 'Close Left Door' : 'Open Left Door'}
                        </button>
                        <button
                            onClick={() => {
                                setRightDoorOpen(prev => {
                                    const newState = !prev
                                    animateDoor(wardrobeDoorRightRef.current!, newState, false)
                                    return newState
                                })
                            }}
                            className="w-full px-3 py-2 rounded-sm font-medium transition-all duration-200 cursor-pointer bg-black text-white hover:bg-gray-800 border border-black"
                        >
                            {rightDoorOpen ? 'Close Right Door' : 'Open Right Door'}
                        </button>
                    </div>
                </div>

                <div className="mb-3">
                    <h4 className="text-black text-xs font-medium mb-2 uppercase tracking-wide">Drawers</h4>
                    <div className="space-y-2">
                        <button
                            onClick={() => {
                                setDrawer1Open(prev => {
                                    const newState = !prev
                                    animateDrawer(drawer1Ref.current!, newState, "drawer1")
                                    return newState
                                })
                            }}
                            className="w-full px-3 py-2 rounded-sm font-medium transition-all duration-200 cursor-pointer bg-black text-white hover:bg-gray-800 border border-black"
                        >
                            {drawer1Open ? 'Close Drawer 1' : 'Open Drawer 1'}
                        </button>
                        <button
                            onClick={() => {
                                setDrawer2Open(prev => {
                                    const newState = !prev
                                    animateDrawer(drawer2Ref.current!, newState, "drawer2")
                                    return newState
                                })
                            }}
                            className="w-full px-3 py-2 rounded-sm font-medium transition-all duration-200 cursor-pointer bg-black text-white hover:bg-gray-800 border border-black"
                        >
                            {drawer2Open ? 'Close Drawer 2' : 'Open Drawer 2'}
                        </button>
                        <button
                            onClick={() => {
                                setDrawer3Open(prev => {
                                    const newState = !prev
                                    animateDrawer(drawer3Ref.current!, newState, "drawer3")
                                    return newState
                                })
                            }}
                            className="w-full px-3 py-2 rounded-sm font-medium transition-all duration-200 cursor-pointer bg-black text-white hover:bg-gray-800 border border-black"
                        >
                            {drawer3Open ? 'Close Drawer 3' : 'Open Drawer 3'}
                        </button>
                    </div>
                </div>

                <div>
                    <h4 className="text-black text-xs font-medium mb-2 uppercase tracking-wide">Lighting</h4>
                    <button
                        onClick={() => setIsLightOn(prev => !prev)}
                        className="w-full px-3 py-2 rounded-sm font-medium transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 bg-black text-white hover:bg-gray-800 border border-black"
                    >
                        <span className={`w-2 h-2 rounded-full ${isLightOn ? 'bg-white' : 'bg-gray-400'}`}></span>
                        {isLightOn ? 'Turn Off Light' : 'Turn On Light'}
                    </button>
                </div>
            </div>

            <div
                className="fixed pointer-events-none z-50 transition-all duration-150 ease-out"
                style={{
                    left: mousePos.x - 15,
                    top: mousePos.y - 15,
                    width: 30,
                    height: 30,
                    background:
                        "radial-gradient(circle, rgba(135, 206, 235, 0.4) 0%, rgba(135, 206, 235, 0.2) 40%, rgba(135, 206, 235, 0.1) 70%, transparent 100%)",
                    borderRadius: "50%",
                    boxShadow: "0 0 20px rgba(135, 206, 235, 0.3), 0 0 40px rgba(135, 206, 235, 0.15)",
                    border: "1px solid rgba(135, 206, 235, 0.4)",
                }}
            >
                <div className="absolute inset-0 bg-gradient-to-r from-sky-300 to-blue-300 rounded-full opacity-15 animate-pulse"></div>
            </div>
        </div>
    )
}

export default WardrobeScene
