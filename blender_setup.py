"""
MITER SAW GLB ORGANIZER — SIMPLIFIED
======================================
1. Open in Blender Scripting tab, click Run
2. Switch to Layout, press N, find CutList tab
3. Import GLB
4. Select parts (Shift+click for multiple), assign to group
5. "All Remaining -> BASE" for everything else
6. Set arm pivot, Export
"""

import bpy
import os
from collections import defaultdict
from mathutils import Vector

GLB_PATH = os.path.expanduser("~/cut-list/miter_saw.glb")
EXPORT_PATH = os.path.expanduser("~/cut-list/miter_saw_organized.glb")

GROUP_COLORS = {
    'BLADE':     (0.2, 0.6, 1.0, 1.0),
    'ARM':       (1.0, 0.3, 0.1, 1.0),
    'TURNTABLE': (0.1, 0.9, 0.3, 1.0),
    'BASE':      (0.7, 0.7, 0.7, 1.0),
    'GUARD':     (0.9, 0.1, 0.9, 1.0),
}

# ── Storage ──
_groups = {}

def set_group(name, group):
    _groups[name] = group

def get_group(name):
    return _groups.get(name, 'UNASSIGNED')

def get_mesh_objects():
    return [o for o in bpy.data.objects if o.type == 'MESH']

def colorize_object(obj, group):
    color = GROUP_COLORS.get(group, (0.4, 0.4, 0.4, 0.3))
    mat_name = f"CL_{group}"
    mat = bpy.data.materials.get(mat_name)
    if not mat:
        mat = bpy.data.materials.new(mat_name)
        mat.diffuse_color = color
        mat.use_nodes = False
    obj.active_material = mat
    obj.color = color

def colorize_all():
    for obj in get_mesh_objects():
        colorize_object(obj, get_group(obj.name))

def count_groups():
    counts = defaultdict(int)
    for g in _groups.values():
        counts[g] += 1
    total = len(get_mesh_objects())
    counts['UNASSIGNED'] = total - sum(counts.values())
    return dict(counts), total


# ── Operators ──

class CUTLIST_OT_import(bpy.types.Operator):
    bl_idname = "cutlist.import_glb"
    bl_label = "Import Saw GLB"
    def execute(self, context):
        bpy.ops.import_scene.gltf(filepath=GLB_PATH)
        for area in context.screen.areas:
            if area.type == 'VIEW_3D':
                for space in area.spaces:
                    if space.type == 'VIEW_3D':
                        space.shading.type = 'SOLID'
                        space.shading.color_type = 'OBJECT'
        self.report({'INFO'}, f"Imported {len(get_mesh_objects())} objects")
        return {'FINISHED'}


class CUTLIST_OT_assign(bpy.types.Operator):
    bl_idname = "cutlist.assign_group"
    bl_label = "Assign Selected"
    group: bpy.props.StringProperty()
    def execute(self, context):
        count = 0
        for obj in context.selected_objects:
            if obj.type == 'MESH':
                set_group(obj.name, self.group)
                colorize_object(obj, self.group)
                count += 1
        self.report({'INFO'}, f"Assigned {count} to {self.group}")
        return {'FINISHED'}


class CUTLIST_OT_remaining_base(bpy.types.Operator):
    bl_idname = "cutlist.remaining_base"
    bl_label = "All Remaining -> BASE"
    def execute(self, context):
        count = 0
        for obj in get_mesh_objects():
            if get_group(obj.name) == 'UNASSIGNED':
                set_group(obj.name, 'BASE')
                colorize_object(obj, 'BASE')
                count += 1
        self.report({'INFO'}, f"Assigned {count} to BASE")
        return {'FINISHED'}


class CUTLIST_OT_unassign(bpy.types.Operator):
    bl_idname = "cutlist.unassign"
    bl_label = "Unassign Selected"
    def execute(self, context):
        for obj in context.selected_objects:
            if obj.type == 'MESH':
                set_group(obj.name, 'UNASSIGNED')
                colorize_object(obj, 'UNASSIGNED')
        return {'FINISHED'}


class CUTLIST_OT_select_group(bpy.types.Operator):
    bl_idname = "cutlist.select_group"
    bl_label = "Select Group"
    group: bpy.props.StringProperty()
    def execute(self, context):
        bpy.ops.object.select_all(action='DESELECT')
        for obj in get_mesh_objects():
            if get_group(obj.name) == self.group:
                obj.select_set(True)
        self.report({'INFO'}, f"Selected all {self.group}")
        return {'FINISHED'}


class CUTLIST_OT_set_pivot(bpy.types.Operator):
    bl_idname = "cutlist.set_pivot"
    bl_label = "Set Arm Pivot"
    def execute(self, context):
        obj = context.active_object
        if obj:
            center = sum((Vector(b) for b in obj.bound_box), Vector()) / 8
            world_center = obj.matrix_world @ center
            context.scene['cutlist_arm_pivot'] = list(world_center)
            self.report({'INFO'}, f"Pivot: {world_center.x:.1f}, {world_center.y:.1f}, {world_center.z:.1f}")
        return {'FINISHED'}


class CUTLIST_OT_export(bpy.types.Operator):
    bl_idname = "cutlist.export_glb"
    bl_label = "Export Organized GLB"
    def execute(self, context):
        # Create empty parents
        empties = {}
        for name in ['base', 'turntable', 'arm', 'blade', 'guard']:
            empty = bpy.data.objects.new(name, None)
            context.collection.objects.link(empty)
            empties[name] = empty

        empties['blade'].parent = empties['arm']
        empties['guard'].parent = empties['arm']
        empties['arm'].parent = empties['turntable']

        pivot = context.scene.get('cutlist_arm_pivot')
        if pivot:
            empties['arm'].location = Vector(pivot)

        for obj in get_mesh_objects():
            g = get_group(obj.name)
            key = g.lower()
            if key in empties:
                obj.parent = empties[key]

        bpy.ops.object.select_all(action='SELECT')
        bpy.ops.export_scene.gltf(
            filepath=EXPORT_PATH,
            export_format='GLB',
            use_selection=True,
            export_apply=True,
        )
        self.report({'INFO'}, f"Exported to {EXPORT_PATH}")
        return {'FINISHED'}


# ── Panel ──

class CUTLIST_PT_panel(bpy.types.Panel):
    bl_label = "CutList Saw Setup"
    bl_idname = "CUTLIST_PT_panel"
    bl_space_type = 'VIEW_3D'
    bl_region_type = 'UI'
    bl_category = 'CutList'

    def draw(self, context):
        layout = self.layout
        counts, total = count_groups()

        box = layout.box()
        box.operator("cutlist.import_glb", icon='IMPORT')

        box = layout.box()
        box.label(text="Groups:")
        for g in ['BLADE', 'ARM', 'GUARD', 'TURNTABLE', 'BASE', 'UNASSIGNED']:
            row = box.row(align=True)
            row.label(text=f"{g}: {counts.get(g, 0)}")
            if g != 'UNASSIGNED':
                op = row.operator("cutlist.select_group", text="", icon='RESTRICT_SELECT_OFF')
                op.group = g

        box = layout.box()
        box.label(text="Select parts, then assign:")
        if context.active_object and context.active_object.type == 'MESH':
            box.label(text=f"Active: {context.active_object.name}")
            box.label(text=f"Group: {get_group(context.active_object.name)}")
        n = len([o for o in context.selected_objects if o.type == 'MESH'])
        box.label(text=f"{n} mesh(es) selected")

        col = box.column(align=True)
        for g in ['BLADE', 'ARM', 'GUARD', 'TURNTABLE', 'BASE']:
            op = col.operator("cutlist.assign_group", text=f"-> {g}")
            op.group = g
        box.operator("cutlist.unassign", text="Unassign", icon='X')
        box.separator()
        box.operator("cutlist.remaining_base", icon='CHECKBOX_HLT')

        box = layout.box()
        box.label(text="Arm Pivot:")
        box.operator("cutlist.set_pivot", icon='CURSOR')
        pivot = context.scene.get('cutlist_arm_pivot')
        if pivot:
            box.label(text=f"({pivot[0]:.1f}, {pivot[1]:.1f}, {pivot[2]:.1f})")

        box = layout.box()
        box.operator("cutlist.export_glb", icon='EXPORT')


# ── Register ──

classes = [
    CUTLIST_OT_import, CUTLIST_OT_assign, CUTLIST_OT_remaining_base,
    CUTLIST_OT_unassign, CUTLIST_OT_select_group, CUTLIST_OT_set_pivot,
    CUTLIST_OT_export, CUTLIST_PT_panel,
]

for cls in classes:
    try: bpy.utils.unregister_class(cls)
    except: pass
    bpy.utils.register_class(cls)

print("CutList panel ready — check sidebar (N) > CutList tab")
