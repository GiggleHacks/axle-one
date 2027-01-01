extends SceneTree
# jungle_export.gd v1.0 - dumps the jungle map of the Godot project in true metres. Copy it into game/tools there, make a folder raw beside game, then: godot --headless --path game -s tools/jungle_export.gd. Next: tools/build_jungle.py
const S := 1.2
var main: Node
var f: FileAccess
var head := {}
func put(a) -> Array:
	var b: PackedByteArray = a.to_byte_array()
	var at := f.get_position()
	f.store_buffer(b)
	return [at, b.size()]
func art(a: Array) -> Dictionary:
	# positions float3, normals float3, colours float4, uv float2, uv2 float2
	return {n = a[0].size(), p = put(a[0]), m = put(a[1]), c = put(a[2]), u = put(a[3]), w = put(a[4])}
func xf(t: Transform3D) -> Array:
	return [t.basis.x.x, t.basis.x.y, t.basis.x.z, t.basis.y.x, t.basis.y.y, t.basis.y.z, t.basis.z.x, t.basis.z.y, t.basis.z.z, t.origin.x / S, t.origin.y / S, t.origin.z / S]
func v3(v: Vector3) -> Array: return [v.x / S, v.y / S, v.z / S]
func _initialize() -> void:
	main = load("res://main.tscn").instantiate()
	root.add_child(main)
	_run()
func _run() -> void:
	for i in 3: await physics_frame
	root.get_node("Con").run("bot_count 0")
	root.get_node("Con").run("map jungle")
	for i in 8: await physics_frame
	var A = main.arena
	f = FileAccess.open("../raw/raw.bin", FileAccess.WRITE)
	var rocks := []
	for id in A.rock.pieces:
		var p = A.rock.pieces[id]
		var planes := []
		for k in p.hull.faces.size():
			var n: Vector3 = p.hull.normals[k]
			planes.append([n.x, n.y, n.z, n.dot(p.hull.faces[k][0]) / S])
		rocks.append({flag = p.flag, planes = planes, lo = v3(p.hull.box.position), hi = v3(p.hull.box.end), art = art(A.rock.art_of(p))})
	head.rocks = rocks
	var items := []
	for id in A.props.items:
		var it = A.props.items[id]
		var so := []
		for s in it.solids: so.append([xf(s[0]), v3(s[1])])
		var pane = null
		if it.glass: pane = [v3(it.glass.position), v3(it.glass.mesh.size)]
		items.append({mode = it.mode, hp = it.hp, tree = it.make.is_valid(), lo = v3(it.box.position), hi = v3(it.box.end), solids = so, pane = pane, art = art(it.art) if it.art.size() == 5 else null, leaf = art(it.leaves) if it.leaves.size() == 5 else null})
	head.items = items
	var doors := []
	for d in A.doors:
		doors.append({at = v3(d.position), shut = d.shut, swing = d.swing, size = v3(d.size), art = art(d.item.art)})
	head.doors = doors
	var kinds := []
	for k in A.grove._kinds:
		kinds.append({near = art(k.near), far = art(k.far), hp = k.hp})
	head.kinds = kinds
	var plants := []
	for p in A.grove.plants: plants.append([p[0], xf(p[1]), p[3]])
	head.plants = plants
	var seen := {}
	var meshes := []
	var patches := []
	for cell in A.grove._patches:
		for view in A.grove._patches[cell]:
			var mm: MultiMesh = view[0].multimesh
			if not seen.has(mm.mesh):
				seen[mm.mesh] = meshes.size()
				var a = mm.mesh.surface_get_arrays(0)
				var full := [PackedVector3Array(), PackedVector3Array(), PackedColorArray(), PackedVector2Array(), PackedVector2Array()]
				for i in a[Mesh.ARRAY_INDEX]:
					full[0].append(a[Mesh.ARRAY_VERTEX][i]); full[1].append(a[Mesh.ARRAY_NORMAL][i]); full[2].append(a[Mesh.ARRAY_COLOR][i]); full[3].append(a[Mesh.ARRAY_TEX_UV][i]); full[4].append(a[Mesh.ARRAY_TEX_UV2][i])
				meshes.append(art(full))
			for n in view[1].size():  # worked out again as in grove.gd lay_cover: without a window Godot forgets where they were
				var p: Vector2 = view[1][n]
				var turn := Basis(Vector3.UP, (absi(int(p.x * 7.0) + int(p.y * 13.0)) % 4) * PI * 0.5)
				var mid: float = A.grove.height.call(p.x, p.y)
				var row := [seen[mm.mesh], xf(Transform3D(turn, Vector3(p.x, mid, p.y) * S))]
				for corner in [Vector3(-3, 0, -3), Vector3(3, 0, -3), Vector3(-3, 0, 3), Vector3(3, 0, 3)]:
					var w: Vector3 = turn * corner
					row.append(A.grove.height.call(p.x + w.x, p.y + w.z) - mid)
				patches.append(row)
	head.patchMeshes = meshes
	head.patches = patches
	var nodes := []
	for c in A.get_children():
		nodes.append([c.get_class(), str(c.name)])
		if c is OmniLight3D: nodes[-1].append([v3(c.position), c.light_color.r, c.light_color.g, c.light_color.b, c.light_energy, c.omni_range / S])
	head.nodes = nodes
	f.close()
	A.wide._cover.save_png("../raw/cover.png")
	var g = A.rock.material.get_shader_parameter("grain")
	for i in 60:
		if g.get_image(): break
		await create_timer(0.1).timeout
	g.get_image().save_png("../raw/grain.png")
	var j := FileAccess.open("../raw/raw.json", FileAccess.WRITE)
	j.store_string(JSON.stringify(head)); j.close()
	print("rocks %d items %d doors %d plants %d patches %d meshes %d" % [rocks.size(), items.size(), doors.size(), plants.size(), patches.size(), meshes.size()])
	quit()
